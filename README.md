# AI LearnIQ

### AI-Powered Knowledge Retention Prediction and Personalized Learning Platform

AI LearnIQ is a full-stack educational application designed to help students organize their learning, assess their knowledge, monitor retention and plan their study sessions. It combines a React interface, a Node.js REST API, a MySQL database and a Python machine learning service.

## Project Objectives

- Support personalized and organized learning.
- Help students monitor knowledge retention and learning progress.
- Provide quizzes and performance analytics.
- Support study planning and data-driven revision decisions.

## Features

- **User authentication:** Registration and login with JWT authentication and bcrypt password hashing.
- **Dashboard:** Overview of learning activity and progress.
- **Subject and topic management:** Organize learning content by subject and topic.
- **Learning materials:** Backend support for managing study resources.
- **Quizzes:** Quiz generation, quiz management and attempt tracking.
- **Retention prediction:** Python ML service and backend prediction routes designed to support knowledge retention assessment.
- **Study planner:** Personalized study planning and configurable daily study goals.
- **Analytics:** Learning performance and progress insights.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React.js, Vite, HTML, CSS, JavaScript |
| Backend | Node.js, Express.js |
| Database | MySQL, mysql2 |
| Machine learning service | Python |
| Authentication | JSON Web Tokens (JWT), bcryptjs |
| Configuration | dotenv |
| Version control | Git, GitHub |

## System Architecture

```mermaid
flowchart TD
    A[Student] --> B[React Frontend]
    B --> C[Node.js / Express API]
    C --> D[(MySQL Database)]
    C --> E[Python ML Service]
    E --> C
    C --> B
```

The frontend communicates with the backend API. The backend manages authentication, learning data and database operations, and includes routes for machine learning and predictions. The diagram represents the intended high-level architecture; the exact ML integration and prediction algorithm should be documented after verification.

## Project Structure

```text
AI-LearnIQ/
├── backend/
│   ├── middleware/
│   │   └── auth.js
│   ├── ml_service/
│   │   └── app.py
│   ├── routes/
│   │   ├── analytics.js
│   │   ├── auth.js
│   │   ├── materials.js
│   │   ├── ml.js
│   │   ├── planner.js
│   │   ├── predictions.js
│   │   ├── quizAttempts.js
│   │   ├── quizgenerator.js
│   │   ├── quizzes.js
│   │   ├── subjects.js
│   │   └── topics.js
│   ├── db.js
│   ├── index.js
│   ├── test-db.js
│   ├── package.json
│   └── package-lock.json
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── context/
│   │   ├── pages/
│   │   ├── styles/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.js
├── .gitignore
└── README.md
```

## Local Installation

### Prerequisites

- Git
- Node.js and npm
- Python and pip
- MySQL Server

### 1. Clone the repository

```bash
git clone https://github.com/jithendra-2007/AI-LearnIQ.git
cd AI-LearnIQ
```

### 2. Configure the backend

```bash
cd backend
npm ci
```

Create a local `backend/.env` file with your own configuration:

```dotenv
DB_HOST=localhost
DB_USER=your_mysql_user
DB_PASSWORD=your_mysql_password
DB_NAME=ai_learniq
DB_PORT=3306
JWT_SECRET=replace_with_a_strong_random_secret
```

These are placeholders, not real credentials. Additional environment variables may be required by the backend. Never commit the actual `.env` file.

Create the MySQL database:

```sql
CREATE DATABASE IF NOT EXISTS ai_learniq;
```

**Important:** Creating the database alone is not sufficient. The required tables and schema must also be initialized. A database schema or migration file has not yet been verified in this repository.

To inspect available backend npm scripts, run `npm run`. The backend entry point is `index.js`; from the backend directory, it can be launched with `node index.js` once configuration and database setup are complete.

### 3. Configure the Python ML service

From the project root, create a Python virtual environment:

```bash
python -m venv venv
```

Activate it on Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

On macOS or Linux:

```bash
source venv/bin/activate
```

The ML service source is located at `backend/ml_service/app.py`. Its exact Python dependencies, launch command, port and model details still need to be verified and documented. A verified `requirements.txt` should be added before relying on a fresh installation.

### 4. Configure and start the frontend

Open another terminal from the project root:

```bash
cd frontend
npm ci
```

Review `frontend/.env.example` and create a local `.env` file if required, using the appropriate backend API URL. Do not place private secrets in frontend environment variables.

```bash
npm run dev
```

Open the local frontend at:

```text
http://localhost:5173/
```

The backend, database and ML service must be configured and running for their corresponding features to work.

## Security and Configuration

- Passwords are hashed using bcrypt before storage.
- Authentication uses JWT tokens with a seven-day expiry in the current code.
- Database credentials and JWT secrets are loaded from environment variables.
- The reviewed authentication queries use parameterized SQL.
- Local environment files, virtual environments, dependency folders and personal documents are excluded from Git.

These measures are not a substitute for a full production security review.

## Project Status

- [x] Frontend and backend source code uploaded to GitHub
- [x] Python ML service source included
- [x] Local frontend running during development
- [ ] Verify database schema and fresh-install instructions
- [ ] Document Python dependencies and ML model details
- [ ] Complete end-to-end testing and production security review
- [ ] Deploy frontend, backend, database and ML service

## Future Enhancements

- Improve and evaluate retention prediction accuracy.
- Expand personalized study recommendations.
- Add richer learning analytics and progress visualizations.
- Complete cloud deployment and reproducible installation documentation.

## Author

**GitHub:** [jithendra-2007](https://github.com/jithendra-2007)

**Project repository:** [AI-LearnIQ](https://github.com/jithendra-2007/AI-LearnIQ)

Developed as an educational project focused on AI-assisted learning and knowledge retention.
