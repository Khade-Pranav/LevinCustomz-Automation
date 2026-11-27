# LevinCustomz — Business Automation Platform

A full-stack business automation platform for an LED lighting business, combining customer and distributor storefronts, administrative operations, inventory management and AI-assisted document processing and demand estimation.

**Live website:** [www.levincustomz.com](https://www.levincustomz.com)

## Internship context

This project was part of a one-month internship at LevinCustomz. The features below describe the overall project implementation, rather than claiming individual ownership of every module.

## Key features

- **Customer portal:** product browsing, registration, shopping cart and order workflows.
- **Distributor portal:** product catalogue, ordering, order tracking and profile management.
- **Admin dashboard:** product, inventory, customer, distributor and order management.
- **Business analytics:** dashboard charts, stock alerts and notifications.
- **Demand estimation:** historical order aggregation by product and month, with scheduled prediction synchronization.
- **Document processing:** cheque OCR using EasyOCR and browser-side OCR tooling; optional external AI-assisted extraction.
- **Authentication:** JWT-based authentication, password hashing and role-based access controls.
- **Media management:** Cloudinary integration for product images.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, Zustand, React Router |
| Backend | Node.js, Express, Mongoose, JWT, bcryptjs |
| Database | MongoDB |
| AI service | Python, FastAPI, Pydantic, EasyOCR, Pillow |
| Analytics and automation | Recharts, node-cron, custom Python demand estimator |
| Media | Cloudinary |

## System architecture

```mermaid
flowchart TD
    U[Customers / Distributors / Admin] --> F[React frontend]
    F --> B[Express REST API]
    B --> D[(MongoDB)]
    B --> C[Cloudinary]
    B --> A[FastAPI AI service]
    A --> D
    A --> O[OCR and demand estimation]
    B --> S[Scheduled prediction synchronization]
    S --> A
```

## AI and automation

The Python service exposes demand prediction, model training and cheque OCR endpoints. The demand estimator uses a custom label encoder and aggregates historical quantities by product and month. It is a lightweight historical baseline, not a validated advanced forecasting model. The backend includes scheduled synchronization of predictions and inventory-related alerts.

## Project structure

```text
levincustomz-automation/
├── ai-service/          # FastAPI, OCR and demand estimation
├── backend/             # Express API, controllers, models and routes
├── frontend/            # React application
└── README.md
```

Internal documentation, development seed scripts, payment assets and trained artifacts may be excluded from a portfolio copy for confidentiality.

## Local development

Prerequisites: Node.js compatible with the project's Vite version, npm, Python, and an authorized development MongoDB database. Use development-only accounts and credentials.

### Backend

```bash
cd backend
npm ci
npm run dev
```

Configure a local `backend/.env` before starting:

```dotenv
PORT=5000
MONGO_URI=<development-database-uri>
JWT_SECRET=<development-secret>
CLIENT_URL=http://localhost:5173
AI_SERVICE_URL=http://127.0.0.1:8000
CLOUDINARY_CLOUD_NAME=<cloud-name>
CLOUDINARY_API_KEY=<key>
CLOUDINARY_API_SECRET=<secret>
```

Optional external AI features require their own authorized provider configuration.

### AI service

From the project root, in a separate terminal:

```powershell
cd ai-service
python -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
.venv\Scripts\python.exe -m uvicorn main:app --port 8000
```

Use a compatible Python version for EasyOCR and its dependencies. Demand training requires an authorized development database; review and externalize the database configuration in `train_demand.py` before training. If model artifacts are excluded, authorized training is required for model-based predictions.

### Frontend

From the project root, in another terminal:

```bash
cd frontend
npm ci
npm run dev
```

Optional `frontend/.env`:

```dotenv
VITE_API_URL=http://localhost:5000/api
```

Open the local URL printed by Vite (typically `http://localhost:5173`). Payment and media integrations may require additional authorized development configuration. Do not use production credentials or run seed scripts against production.

## Limitations and future improvements

- Evaluate demand estimates against held-out historical data and compare forecasting baselines.
- Improve OCR validation and handling of low-quality documents.
- Expand automated integration tests and monitoring.
- Strengthen configuration management and security review.

## Ownership and confidentiality

This is an internship project associated with LevinCustomz. Source code, branding, business data and deployment access remain subject to the applicable company permissions and agreements. No open-source license is asserted here.
