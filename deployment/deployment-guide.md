# Deployment Guide

## Prerequisites
- Node.js >= 16
- Firebase CLI (`npm i -g firebase-tools`)

## Setup
1. `firebase login`
2. `firebase init hosting firestore`
3. Update `src/js/config/firebase-config.js` with your project IDs

## Local Emulators
- `npm run emulators`

## Deploy
- Hosting: `npm run deploy:hosting`
- Firestore rules/indexes: `npm run deploy:firestore`


