🩸 BloodConnect – Blood Donation Application

A full-stack blood donation platform designed to connect blood donors with people in need. BloodConnect makes it easier to find donors, create and manage blood donation requests, support organizations through online funding, and promote blood donation awareness.

🌐 Live Website

Frontend: [Add your deployed frontend URL]

Backend API: [Add your deployed backend URL]

📌 Project Purpose

The purpose of BloodConnect is to create an accessible and user-friendly platform that simplifies the blood donation process.

The application connects donors with blood recipients, allows users to manage donation requests, provides role-based dashboard access, and enables organizations to receive financial support through secure online payments.

It also includes an AI-powered chatbot to provide general information about blood donation, donor eligibility, preparation, and aftercare.

✨ Key Features

🔐 Authentication & Authorization

User registration and login using Better Auth.

Secure authentication with MongoDB integration.

JWT-based authentication support.

Role-based access control.

Three user roles: Admin, Volunteer, and Donor.

Default user role is Donor.

Blocked users are restricted from performing protected actions.

Persistent authentication for private dashboard access.

👤 User Profile Management

View personal profile information.

Update name, avatar, blood group, and address.

Email address remains read-only.

Upload profile avatars using ImageBB.

🩸 Blood Donation Management

Create blood donation requests.

View donation request details.

Edit and delete personal donation requests.

Search and filter donation requests by status.

Pagination for donation request listings.

Donate to pending blood donation requests.

Manage donation status:

Pending

In Progress

Done

Canceled

Display donor information when a request is accepted.

🔎 Search Donors

Search donors by blood group.

Filter donors by district.

Filter donors by upazila.

Display matching donor information.

📊 Role-Based Dashboard

Donor Dashboard

View dashboard statistics and recent donation requests.

Manage personal donation requests.

Create, update, and delete donation requests.

Update donation status where permitted.

Admin Dashboard

View total users, funding, and donation requests.

Manage all registered users.

Block and unblock users.

Promote donors to volunteers or admins.

Manage all blood donation requests.

Access dashboard charts and statistics.

Volunteer Dashboard

View dashboard statistics.

View all blood donation requests.

Filter donation requests.

Update donation statuses.

Restricted access to administrative operations.

💳 Funding & Online Payment

View funding records in a table.

Give funds to support the organization.

Review funding information before payment.

SSLCommerz payment gateway integration.

Unique transaction ID generation.

Payment success, failure, and cancellation handling.

Payment validation and funding record management.

🤖 AI-Powered Blood Donation Chatbot

AI-powered chatbot using Google Gemini.

Answers general blood donation questions.

Provides information about donor eligibility.

Explains blood donation preparation and procedures.

Provides post-donation care information.

Includes medical advice disclaimers.

📱 Responsive Design

Responsive landing page.

Mobile-friendly navigation.

Responsive dashboard sidebar.

Consistent UI components.

User-friendly layouts for desktop, tablet, and mobile devices.

🛠️ Technology Stack

Frontend

Next.js (App Router)

React

TypeScript

Tailwind CSS

UI component library

Authentication

Better Auth

MongoDB Adapter

JWT

Role-Based Access Control

Backend

Node.js

Express.js

TypeScript / JavaScript

MongoDB

Modular architecture

Payment Gateway

SSLCommerz

AI Integration

Google Gemini API

Image Upload

ImageBB

📦 Important NPM Packages

The project uses packages for the following purposes:

Package / Technology

Purpose

next

Frontend framework

react

UI development

react-dom

React rendering

better-auth

Authentication

mongodb

Database integration

express

Backend API

jsonwebtoken

JWT functionality

tailwindcss

Styling

TypeScript

Type safety

Google Gemini SDK

AI chatbot

SSLCommerz integration package

Payment processing

ImageBB API

Image uploads

See the frontend and backend package.json files for the complete and exact dependency lists.


🔑 User Roles

Role

Permissions

Donor

Manage profile, create donation requests, search donors, and donate blood

Volunteer

View and update blood donation request statuses

Admin

Manage users, roles, funding statistics, and all donation requests

Newly registered users receive the Donor role by default.

An administrator can assign Admin privileges directly through the database.

💳 Payment Integration

BloodConnect integrates SSLCommerz to facilitate online funding.

Payment workflow:

User visits the Funding page.

User clicks the Give Fund button.

User reviews the funding information.

User proceeds to the SSLCommerz payment gateway.

The payment gateway processes the transaction.

The backend validates the payment.

Successful funding transactions are recorded in MongoDB.

The user receives the payment result.

🔒 Security

Environment variables for sensitive configuration.

MongoDB credentials protected through environment variables.

Authentication and role-based authorization.

Protected dashboard routes.

Backend authorization middleware.

Blocked-user restrictions.

Payment transaction validation.

Unique payment transaction identifiers.

🚀 Deployment

The application can be deployed using:

Frontend: Vercel

Backend: Render / Railway / other Node.js hosting providers

Database: MongoDB Atlas

Before deployment:

Configure production environment variables.

Update frontend API URLs.

Configure backend CORS for the production frontend.

Configure SSLCommerz production credentials and callback URLs.

Verify MongoDB production connectivity.

Test authentication and protected APIs.

Verify direct page reloads on private routes.

Test payment success and failure callbacks.

👨‍💻 Development

This project was developed as part of Programming Hero Assignment 10 (CAT_0002).

The project focuses on:

Full-stack application development.

Authentication and authorization.

Role-based access control.

REST API development.

MongoDB database management.

Online payment integration.

AI-powered chatbot integration.

Responsive UI/UX design.

📄 License

This project was developed for educational and assignment purposes.

BloodConnect – Every Drop Counts. Every Donation Matters. 🩸