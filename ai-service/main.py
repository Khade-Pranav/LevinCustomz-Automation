import os
import re
import pickle
import io
import base64
import json
import urllib.request
from urllib.error import URLError, HTTPError
from contextlib import asynccontextmanager
from fastapi import FastAPI, File, UploadFile, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from PIL import Image
try:
    import numpy as np
except ImportError:
    np = None

from train_demand import PurePythonRegressor, SimpleLabelEncoder

@asynccontextmanager
async def lifespan(app: FastAPI):
    load_prediction_model()
    load_ocr_reader()
    yield

# Initialize FastAPI
app = FastAPI(title="Levin Customz AI Service", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global variables for AI models and OCR
demand_model = None
encoders = None
ocr_reader = None

def load_prediction_model():
    global demand_model, encoders
    current_dir = os.path.dirname(__file__)
    model_path = os.path.join(current_dir, "demand_model.pkl")
    encoders_path = os.path.join(current_dir, "encoders.pkl")
    
    if os.path.exists(model_path) and os.path.exists(encoders_path):
        try:
            with open(model_path, "rb") as f:
                demand_model = pickle.load(f)
            with open(encoders_path, "rb") as f:
                encoders = pickle.load(f)
            print("AI demand prediction model loaded successfully!")
        except Exception as e:
            print(f"Error loading pickle models: {e}")
    else:
        print("Model pkl files not found. Run training script first.")

def load_ocr_reader():
    global ocr_reader
    try:
        import easyocr
        # This will download the English model files on first run
        ocr_reader = easyocr.Reader(['en'], gpu=False)
        print("EasyOCR reader initialized successfully.")
    except Exception as e:
        print(f"Error initializing EasyOCR: {e}")
        print("Fallback mock OCR will be used if EasyOCR fails.")

# Lifespan context manager is used instead of startup event

@app.get("/")
def read_root():
    return {"status": "online", "message": "Levin Customz AI Service is running successfully."}

class PredictionRequest(BaseModel):
    product_id: str
    buyer_id: str
    area: str
    month: int
    order_type: str  # 'distributor' or 'customer'

@app.post("/predict-demand")
def predict_demand(req: PredictionRequest):
    global demand_model, encoders
    
    # Reload if not loaded
    if demand_model is None or encoders is None:
        load_prediction_model()
        
    if demand_model is None or encoders is None:
        # Fallback to simple generic prediction if model is not available
        return {"predicted_quantity": 10, "fallback": True, "reason": "Model files not available"}
        
    try:
        # Encode inputs safely. If unseen value, use a fallback category from encoders.
        def encode_value(encoder, val, default_val="unknown"):
            try:
                # Check if label exists in encoder classes
                if val in encoder.classes_:
                    return encoder.transform([val])[0]
                elif default_val in encoder.classes_:
                    return encoder.transform([default_val])[0]
                else:
                    # Fallback to first class
                    return 0
            except:
                return 0
                
        prod_enc = encode_value(encoders["product"], req.product_id)
        buyer_enc = encode_value(encoders["buyer"], req.buyer_id)
        area_enc = encode_value(encoders["area"], req.area)
        type_enc = encode_value(encoders["type"], req.order_type)
        
        features = [[prod_enc, buyer_enc, area_enc, req.month, type_enc]]
        prediction = demand_model.predict(features)[0]
        
        return {"predicted_quantity": max(0, int(round(prediction))), "fallback": False}
    except Exception as e:
        return {"predicted_quantity": 8, "fallback": True, "reason": str(e)}

@app.post("/ocr-cheque")
async def ocr_cheque(file: UploadFile = File(...), x_gemini_key: str = Header(None)):
    global ocr_reader
    
    try:
        # 1. Read file contents
        img_bytes = await file.read()
        image = Image.open(io.BytesIO(img_bytes))
        
        # Determine API key (check header first, then local env)
        api_key = x_gemini_key or os.environ.get("GEMINI_API_KEY")
        
        if api_key:
            key_source = "header" if x_gemini_key else "environment"
            print(f"Gemini API key found (source: {key_source}, length: {len(api_key)}). Attempting extraction using Gemini 2.5 Flash...")
            
            # Identify MIME type based on file extension
            filename_lower = file.filename.lower()
            if filename_lower.endswith(".png"):
                mime_type = "image/png"
            elif filename_lower.endswith(".webp"):
                mime_type = "image/webp"
            elif filename_lower.endswith(".gif"):
                mime_type = "image/gif"
            else:
                mime_type = "image/jpeg"
                
            base64_image = base64.b64encode(img_bytes).decode('utf-8')
            
            prompt = (
                "You are an expert cheque OCR system. Analyze this cheque image. "
                "Extract the following details as accurately as possible:\n"
                "1. Cheque Number (typically a 6-digit number found at the bottom of the cheque between delimiters like ⑈123456⑈).\n"
                "2. Bank Name (e.g. HDFC Bank, ICICI Bank, State Bank of India, Punjab National Bank, etc.).\n"
                "3. Date written on the cheque (in YYYY-MM-DD format if possible, otherwise exactly as written on the cheque).\n"
                "4. Amount written in numbers/digits (e.g. 15000.00, if clearly visible). Do not confuse it with other numbers. If not clearly visible or absent, return null.\n\n"
                "Respond ONLY with a JSON object containing the keys: chequeNumber (string), bankName (string), chequeDate (string), chequeAmount (number or null)."
            )
            
            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": prompt},
                            {
                                "inlineData": {
                                    "mimeType": mime_type,
                                    "data": base64_image
                                }
                            }
                        ]
                    }
                ],
                "generationConfig": {
                    "responseMimeType": "application/json"
                }
            }
            
            req_data = json.dumps(payload).encode('utf-8')
            url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
            
            req = urllib.request.Request(
                url,
                data=req_data,
                headers={"Content-Type": "application/json"},
                method="POST"
            )
            
            try:
                with urllib.request.urlopen(req, timeout=15) as response:
                    res_body = response.read().decode('utf-8')
                    res_json = json.loads(res_body)
                    text_response = res_json['candidates'][0]['content']['parts'][0]['text']
                    details = json.loads(text_response.strip())
                    
                    return {
                        "chequeNumber": str(details.get("chequeNumber", "")).strip(),
                        "bankName": str(details.get("bankName", "")).strip(),
                        "chequeDate": str(details.get("chequeDate", "")).strip(),
                        "chequeAmount": details.get("chequeAmount"),
                        "extractedText": text_response
                    }
            except Exception as gemini_err:
                print(f"Gemini API request failed: {gemini_err}. Falling back to EasyOCR...")
        else:
            print("No Gemini API key provided. Using EasyOCR fallback...")

        # FALLBACK: EasyOCR + Regex
        extracted_text = ""
        cheque_number = ""
        bank_name = ""
        cheque_date = ""
        cheque_amount = None
        
        if ocr_reader is not None and np is not None:
            img_np = np.array(image)
            results = ocr_reader.readtext(img_np)
            texts = [res[1] for res in results]
            extracted_text = " ".join(texts)
            print(f"OCR Extracted: {extracted_text}")
        else:
            extracted_text = f"MOCK OCR: EasyOCR or NumPy was not loaded. Filename: {file.filename}"
            print(extracted_text)

        # 2. Regular Expressions for Cheque details
        # Cheque number: Look for 6 consecutive digits
        digits_6 = re.findall(r'\b\d{6}\b', extracted_text)
        if digits_6:
            cheque_number = digits_6[0]
            
        # Bank Name: Search for popular Indian bank keywords
        indian_banks = [
            "HDFC", "ICICI", "AXIS", "STATE BANK", "SBI", 
            "BANK OF BARODA", "BOB", "PUNJAB NATIONAL", "PNB", 
            "CANARA", "KOTAK", "INDUSIND", "YES BANK", "UNION BANK",
            "FEDERAL BANK", "CENTRAL BANK", "COOPERATIVE BANK"
        ]
        
        for bank in indian_banks:
            if bank.lower() in extracted_text.lower():
                bank_name = f"{bank.title()} Bank" if "bank" not in bank.lower() else bank.title()
                break
                
        if not bank_name:
            bank_word_match = re.search(r'(\b\w+\b\s+){0,2}Bank(\s+\b\w+\b){0,1}', extracted_text, re.IGNORECASE)
            if bank_word_match:
                bank_name = bank_word_match.group(0).strip().title()
            else:
                bank_name = "Unknown Bank"

        # Regex for Cheque Date: look for DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, etc.
        dates = re.findall(r'\b\d{2}[-/\.]\d{2}[-/\.]\d{4}\b|\b\d{2}\s\d{2}\s\d{4}\b', extracted_text)
        if dates:
            cheque_date = dates[0]

        # Regex for Cheque Amount: look for decimal numbers or numbers with commas
        amounts = re.findall(r'\b\d{3,}(?:\.\d{2})?\b|\b\d{1,3}(?:,\d{3})+(?:\.\d{2})?\b', extracted_text)
        if amounts:
            for amt in amounts:
                clean_amt = amt.replace(",", "")
                # Ignore values that match the cheque number or look like full dates/timestamp IDs
                if len(clean_amt) != 6 and not re.match(r'^\d{8}$', clean_amt):
                    try:
                        cheque_amount = float(clean_amt)
                        break
                    except ValueError:
                        pass

        return {
            "chequeNumber": cheque_number,
            "bankName": bank_name,
            "chequeDate": cheque_date,
            "chequeAmount": cheque_amount,
            "extractedText": extracted_text
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"OCR processing failed: {str(e)}")

@app.post("/train")
def trigger_training():
    from train_demand import train_model
    try:
        train_model()
        load_prediction_model()
        return {"status": "success", "message": "Model retrained and loaded successfully!"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Training failed: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)
