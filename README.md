
# 🩸 BloodConnect – Blood Donation Application

**Every Drop Counts. Every Donation Matters.**

BloodConnect is a full-stack blood donation platform that connects blood donors with people in need. It provides an efficient way to search for donors, create blood donation requests, manage donation activities, and support organizations through online funding.

---

## 🌐 Live Links

- **Fullstack Live-link: https://blood-connect-web-taupe.vercel.app
- **Frontend: https://blood-connect-web-taupe.vercel.app
- **Backend API: https://blood-connect-api-five.vercel.app
- **GitHub Repository - Frontend: https://github.com/umorfarukdev/blood-connect-web
- **GitHub Repository - Backend: https://github.com/umorfarukdev/blood-connect-api

---

## 🎯 Project Purpose

The purpose of BloodConnect is to make blood donation easier, faster, and more accessible.

The platform connects donors with blood recipients, simplifies donation request management, provides role-based dashboards, and allows users to support organizations through secure online payments.

It also includes an AI-powered chatbot that provides general information about blood donation, eligibility, preparation, donation procedures, and aftercare.

---

## ✨ Key Features

### 🔐 Authentication & Authorization
- User registration and login using Better Auth.
- MongoDB authentication adapter.
- Role-based access control.
- Three user roles: Admin, Volunteer, and Donor.
- New users receive the Donor role by default.
- Admin can promote users to Admin or Volunteer.
- Admin can block and unblock users.
- Protected dashboard routes.
- JWT authentication support.

### 👤 User Profile Management
- View personal profile information.
- Update name, avatar, blood group, and address.
- Email address is read-only.
- Upload user avatars using ImageBB.
- District and upazila selection.

### 🩸 Blood Donation Management
- Create blood donation requests.
- View donation request details.
- Edit and delete personal donation requests.
- View recent donation requests.
- Manage all donation requests (Admin).
- Filter requests by donation status.
- Pagination support.
- Donate to pending blood requests.
- Manage donation status:
  - Pending
  - In Progress
  - Done
  - Canceled
- Display donor information when a request is accepted.

### 🔎 Search Donors
- Search donors by blood group.
- Filter donors by district.
- Filter donors by upazila.
- Display matching donor information.

### 📊 Role-Based Dashboard

**Donor Dashboard**
- Personalized dashboard.
- View recent donation requests.
- Create and manage personal requests.
- Update donation status where permitted.
- Manage personal profile.

**Admin Dashboard**
- View total users.
- View total funding.
- View total donation requests.
- Manage all registered users.
- Block and unblock users.
- Promote donors to volunteers or admins.
- Manage all blood donation requests.
- View dashboard statistics and charts.

**Volunteer Dashboard**
- View dashboard statistics.
- View all blood donation requests.
- Filter donation requests.
- Update donation statuses.
- Restricted access to administrative operations.

### 💳 Funding & Payment Integration
- View funding records in a table.
- Give funds to support the organization.
- Review funding information before payment.
- SSLCommerz payment gateway integration.
- Unique transaction ID generation.
- Payment success, failure, and cancellation handling.
- Payment validation.
- Funding transaction management.

### 🤖 AI-Powered Blood Donation Chatbot
- Integrated with Google Gemini AI.
- Answers general blood donation questions.
- Provides donor eligibility information.
- Explains blood donation preparation.
- Explains the donation process.
- Provides post-donation care information.
- Includes a medical advice disclaimer.

### 📱 Responsive Design
- Responsive landing page.
- Mobile-friendly navigation.
- Responsive dashboard sidebar.
- Consistent UI components.
- Desktop, tablet, and mobile support.

---

## 🛠️ Technology Stack

### Frontend
- Next.js (App Router)
- React
- TypeScript
- Tailwind CSS
- UI component library

### Backend
- Node.js
- Express.js
- TypeScript / JavaScript
- MongoDB
- Modular architecture

### Authentication & Authorization
- Better Auth
- MongoDB Adapter
- JWT
- Role-Based Access Control

### Payment Gateway
- SSLCommerz

### AI Integration
- Google Gemini API

### Image Upload
- ImageBB

---

## 📦 Important NPM Packages

The project uses packages for:

| Package | Purpose |
|---|---|
| next | Frontend framework |
| react | UI development |
| better-auth | Authentication |
| mongodb | Database integration |
| express | Backend API |
| jsonwebtoken | JWT functionality |
| tailwindcss | Styling |
| typescript | Type safety |
| axios | HTTP requests |
| framer-motion | Animations, if configured |
| Google Gemini SDK | AI chatbot |
| SSLCommerz integration package | Payment processing |

See `web/package.json` and `server/package.json` for the complete dependency lists.

---

## 📂 Project Structure

```text
blood-donation-platform/
│
├── web/
│   ├── src/
│   │   ├── app/
│   │   ├── components/
│   │   ├── hooks/
│   │   └── lib/
│   ├── public/
│   ├── package.json
│   └── README.md
│
├── server/
│   ├── src/
│   │   ├── modules/
│   │   ├── middlewares/
│   │   ├── config/
│   │   └── app.ts
│   └── package.json
│
└── README.md
```

---

## ⚙️ Installation & Setup

### Prerequisites

- Node.js
- npm
- MongoDB database
- ImageBB API key
- Google Gemini API key
- SSLCommerz credentials (for payment integration)


---

## 🔑 User Roles & Permissions

| Role | Permissions |
|---|---|
| Donor | Manage profile, search donors, create donation requests, and donate blood |
| Volunteer | View all donation requests and update donation statuses |
| Admin | Manage users, roles, funding statistics, and all donation requests |

Newly registered users receive the Donor role by default.

An administrator can be assigned directly through the database.

---

## 💳 Payment Workflow

BloodConnect integrates SSLCommerz for online funding.

1. User visits the Funding page.
2. User clicks the Give Fund button.
3. User reviews the funding information.
4. User proceeds to the SSLCommerz payment gateway.
5. SSLCommerz processes the payment.
6. Backend validates the payment.
7. Successful transactions are recorded in MongoDB.
8. User receives the payment result.

---

## 🔒 Security

- Environment variables for sensitive configuration.
- MongoDB credentials stored in environment variables.
- Authentication and role-based authorization.
- Protected dashboard routes.
- Backend authorization middleware.
- Blocked-user restrictions.
- Payment transaction validation.
- Unique transaction identifiers.

---

## 🚀 Deployment

Recommended deployment platforms:

| Application | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render / Railway |
| Database | MongoDB Atlas |

### Deployment Checklist

- Configure production environment variables.
- Update frontend API URLs.
- Configure backend CORS.
- Connect production MongoDB.
- Configure SSLCommerz production credentials.
- Configure payment callback and IPN URLs.
- Test authentication and protected APIs.
- Test direct reloads on private routes.
- Test payment success, failure, and cancellation.
- Verify all deployed routes.

---

## 👨‍💻 Development Information

**Assignment:** Assignment-10_CAT_0002

**Project:** BloodConnect – Blood Donation Application

**Development Focus:**
- Full-stack web development.
- Authentication and authorization.
- Role-based access control.
- REST API development.
- MongoDB database management.
- Online payment integration.
- AI-powered chatbot integration.
- Responsive UI/UX design.

---

## 📄 License

This project was developed for educational and assignment purposes.

---

<div align="center">

### 🩸 BloodConnect

**Donate Blood. Save Lives. Make a Difference.**

*Every Drop Counts. Every Donation Matters.*

</div>
