import os
import pickle
from pymongo import MongoClient

# Fallback Regressor implementation in pure Python
class PurePythonRegressor:
    def __init__(self):
        self.weights = {} # Key: "prod_enc_month_enc" -> qty

    def fit(self, X_rows, y_values):
        # X_rows is list of lists/tuples: [prod_enc, buyer_enc, area_enc, month, type_enc]
        # y_values is list of integers
        for i, row in enumerate(X_rows):
            prod_enc = int(row[0])
            month = int(row[3])
            key = f"{prod_enc}_{month}"
            self.weights[key] = self.weights.get(key, 0) + int(y_values[i])

    def predict(self, X_rows):
        predictions = []
        for row in X_rows:
            prod_enc = int(row[0])
            month = int(row[3])
            key = f"{prod_enc}_{month}"
            # Default fallback quantity is 5
            predictions.append(self.weights.get(key, 5))
        return predictions

# Custom simple label encoder
class SimpleLabelEncoder:
    def __init__(self):
        self.classes_ = []
        self.mapping = {}

    def fit(self, data):
        self.classes_ = list(sorted(set(data)))
        self.mapping = {val: idx for idx, val in enumerate(self.classes_)}
        return self

    def transform(self, data):
        return [self.mapping.get(val, 0) for val in data]

def get_mongo_uri():
    env_path = os.path.join(os.path.dirname(__file__), "..", "backend", ".env")
    if os.path.exists(env_path):
        with open(env_path, "r") as f:
            for line in f:
                if line.startswith("MONGO_URI="):
                    return line.strip().split("=", 1)[1]
    return "mongodb://127.0.0.1:27017/levincustomz"

def train_model():
    mongo_uri = get_mongo_uri()
    print(f"Connecting to MongoDB at: {mongo_uri}")
    client = MongoClient(mongo_uri)
    db_name = mongo_uri.split("/")[-1].split("?")[0]
    db = client[db_name]
    
    data = []
    
    # 1. Fetch approved distributor orders
    try:
        dist_orders = list(db.orders.find({"status": "Approved"}))
        print(f"Fetched {len(dist_orders)} distributor orders.")
        for order in dist_orders:
            created_at = order.get("createdAt")
            if not created_at:
                continue
            dist_id = order.get("distributorId")
            dist_info = db.distributors.find_one({"_id": dist_id})
            area = dist_info.get("area", "Unknown") if dist_info else "Unknown"
            
            products = order.get("products", [])
            for item in products:
                prod_id = str(item.get("_id") or item.get("productId") or "")
                if not prod_id:
                    continue
                data.append({
                    "product_id": prod_id,
                    "buyer_id": str(dist_id or "unknown"),
                    "area": area,
                    "month": created_at.month,
                    "order_type": "distributor",
                    "qty": int(item.get("qty", 0))
                })
    except Exception as e:
        print(f"Error fetching distributor orders: {e}")

    # 2. Fetch approved customer orders
    try:
        cust_orders = list(db.customerorders.find({"status": "Approved"}))
        print(f"Fetched {len(cust_orders)} customer orders.")
        for order in cust_orders:
            created_at = order.get("createdAt")
            if not created_at:
                continue
            cust_id = order.get("customerId")
            cust_info = db.users.find_one({"_id": cust_id})
            area = cust_info.get("area", "Unknown") if cust_info else "Unknown"
            
            products = order.get("products", [])
            for item in products:
                prod_id = str(item.get("_id") or "")
                if not prod_id:
                    continue
                data.append({
                    "product_id": prod_id,
                    "buyer_id": str(cust_id or "unknown"),
                    "area": area,
                    "month": created_at.month,
                    "order_type": "customer",
                    "qty": int(item.get("qty", 0))
                })
    except Exception as e:
        print(f"Error fetching customer orders: {e}")

    # 3. Handle Empty Dataset Fallback
    if len(data) < 2:
        print("Dataset empty. Initializing dummy model artifacts.")
        enc = SimpleLabelEncoder().fit(["dummy"])
        encoders = {"product": enc, "buyer": enc, "area": enc, "type": enc}
        model = PurePythonRegressor()
        model.weights["0_1"] = 5
        save_artifacts(model, encoders)
        return

    # Aggregate quantities in pure Python
    # Key: (product_id, buyer_id, area, month, order_type) -> sum(qty)
    agg_map = {}
    for item in data:
        key = (item["product_id"], item["buyer_id"], item["area"], item["month"], item["order_type"])
        agg_map[key] = agg_map.get(key, 0) + item["qty"]

    # Flatten aggregated dict back to list of rows
    agg_data = []
    for key, qty in agg_map.items():
        agg_data.append({
            "product_id": key[0],
            "buyer_id": key[1],
            "area": key[2],
            "month": key[3],
            "order_type": key[4],
            "qty": qty
        })

    # Encode categories using SimpleLabelEncoder
    le_prod = SimpleLabelEncoder().fit([row["product_id"] for row in agg_data])
    le_buyer = SimpleLabelEncoder().fit([row["buyer_id"] for row in agg_data] + ["unknown"])
    le_area = SimpleLabelEncoder().fit([row["area"] for row in agg_data] + ["Unknown", "unknown"])
    le_type = SimpleLabelEncoder().fit([row["order_type"] for row in agg_data] + ["distributor", "customer"])

    X_rows = []
    y_values = []

    for row in agg_data:
        prod_enc = le_prod.transform([row["product_id"]])[0]
        buyer_enc = le_buyer.transform([row["buyer_id"]])[0]
        area_enc = le_area.transform([row["area"]])[0]
        type_enc = le_type.transform([row["order_type"]])[0]
        
        X_rows.append([prod_enc, buyer_enc, area_enc, row["month"], type_enc])
        y_values.append(row["qty"])

    # Train PurePythonRegressor
    print("Training PurePythonRegressor model...")
    model = PurePythonRegressor()
    model.fit(X_rows, y_values)

    encoders = {
        "product": le_prod,
        "buyer": le_buyer,
        "area": le_area,
        "type": le_type
    }
    
    save_artifacts(model, encoders)
    print("Training process finished.")

def save_artifacts(model, encoders):
    current_dir = os.path.dirname(__file__)
    model_path = os.path.join(current_dir, "demand_model.pkl")
    encoders_path = os.path.join(current_dir, "encoders.pkl")
    
    with open(model_path, "wb") as f:
        pickle.dump(model, f)
    with open(encoders_path, "wb") as f:
        pickle.dump(encoders, f)
    print(f"Model saved to: {model_path}")
    print(f"Encoders saved to: {encoders_path}")

if __name__ == "__main__":
    train_model()
