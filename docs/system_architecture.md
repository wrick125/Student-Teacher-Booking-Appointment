# System Architecture

## Overview
- Frontend: HTML/CSS/JS modules
- Backend: Firebase (Auth, Firestore, Functions optional)
- Hosting: Firebase Hosting

## Components
- Auth: role-based access control
- Firestore: collections for users, teachers, students, appointments, messages, logs
- Logger: client-side batching to Firestore

## Environments
- Local: Firebase emulators (auth, firestore, functions)
- Prod: Firebase services


