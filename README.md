# Student-Teacher Appointment Booking System

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Firebase](https://img.shields.io/badge/Firebase-10.7.0-orange.svg)](https://firebase.google.com/)
[![JavaScript](https://img.shields.io/badge/JavaScript-ES6+-yellow.svg)](https://www.ecma-international.org/ecma-262/)

A comprehensive web-based appointment booking system that allows students and teachers to efficiently manage their appointment scheduling. Built with modern web technologies and Firebase backend.

## 🚀 Features

### Admin Features
- **Teacher Management**: Add, update, and delete teacher profiles
- **Student Approval**: Approve or reject student registrations
- **System Monitoring**: View all appointments and system activities
- **Dashboard**: Comprehensive overview of system usage

### Teacher Features
- **Appointment Management**: View, approve, and cancel appointment requests
- **Schedule Management**: Set availability and manage time slots
- **Student Communication**: View and respond to student messages
- **Profile Management**: Update personal and professional information

### Student Features
- **Teacher Search**: Find teachers by department, subject, or availability
- **Appointment Booking**: Request appointments with preferred time slots
- **Messaging**: Send messages to teachers regarding appointments
- **Status Tracking**: Track appointment status and history

## 🛠️ Technology Stack

- **Frontend**: HTML5, CSS3, JavaScript (ES6+)
- **Backend**: Firebase (Authentication, Firestore, Hosting)
- **Database**: Cloud Firestore
- **Authentication**: Firebase Authentication
- **Hosting**: Firebase Hosting
- **Version Control**: Git/GitHub

## 📁 Project Structure

```
student-teacher-appointment-system/
├── README.md
├── index.html                      # Main landing page
├── package.json                    # Project configuration
├── .gitignore                     # Git ignore rules
├── firebase.json                  # Firebase configuration
├── .firebaserc                    # Firebase project settings
├── docs/                          # Documentation
│   ├── LLD_document.md
│   ├── system_architecture.md
│   ├── wireframes.md
│   └── project_report.md
├── src/                           # Source code
│   ├── css/                       # Stylesheets
│   │   ├── style.css             # Main styles
│   │   ├── admin.css             # Admin-specific styles
│   │   ├── teacher.css           # Teacher-specific styles
│   │   └── student.css           # Student-specific styles
│   ├── js/                        # JavaScript modules
│   │   ├── config/               # Configuration files
│   │   │   └── firebase-config.js
│   │   ├── utils/                # Utility modules
│   │   │   ├── logger.js         # Logging system
│   │   │   ├── auth.js           # Authentication
│   │   │   └── common.js         # Common utilities
│   │   ├── modules/              # Feature modules
│   │   │   ├── admin/            # Admin functionality
│   │   │   ├── teacher/          # Teacher functionality
│   │   │   └── student/          # Student functionality
│   │   └── main.js               # Main application entry
│   └── pages/                    # HTML pages
│       ├── admin/                # Admin pages
│       ├── teacher/              # Teacher pages
│       └── student/              # Student pages
├── assets/                       # Static assets
│   ├── images/
│   └── fonts/
├── tests/                        # Test files
│   ├── unit/
│   └── integration/
└── deployment/                   # Deployment configs
    ├── firebase.json
    └── deployment-guide.md
```

## 🚀 Getting Started

### Prerequisites

- Node.js (version 16.0.0 or higher)
- npm (version 7.0.0 or higher)
- Firebase CLI
- Git

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/yourusername/student-teacher-appointment-system.git
   cd student-teacher-appointment-system
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Setup Firebase**
   ```bash
   # Login to Firebase
   firebase login
   
   # Initialize Firebase project
   firebase init
   ```

4. **Configure Firebase**
   - Create a new Firebase project at [Firebase Console](https://console.firebase.google.com/)
   - Enable Authentication (Email/Password)
   - Enable Firestore Database
   - Enable Hosting
   - Copy your Firebase config to `src/js/config/firebase-config.js`

5. **Setup Firestore Security Rules**
   ```javascript
   // firestore.rules
   rules_version = '2';
   service cloud.firestore {
     match /databases/{database}/documents {
       // Users can read/write their own data
       match /users/{userId} {
         allow read, write: if request.auth != null && request.auth.uid == userId;
       }
       
       // Admin can read/write all data
       match /{document=**} {
         allow read, write: if request.auth != null && 
           get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role == 'admin';
       }
       
       // Students can read teachers and create appointments
       match /teachers/{document} {
         allow read: if request.auth != null;
       }
       
       match /appointments/{document} {
         allow create: if request.auth != null;
         allow read, update: if request.auth != null && 
           (resource.data.studentId == request.auth.uid || 
            resource.data.teacherId == request.auth.uid);
       }
     }
   }
   ```

6. **Start development server**
   ```bash
   npm run dev
   ```

7. **Access the application**
   Open `http://localhost:5000` in your browser

## 🔧 Configuration

### Firebase Configuration

Update `src/js/config/firebase-config.js` with your Firebase project settings:

```javascript
const firebaseConfig = {
  apiKey: "your-api-key",
  authDomain: "your-project-id.firebaseapp.com",
  projectId: "your-project-id",
  storageBucket: "your-project-id.appspot.com",
  messagingSenderId: "123456789",
  appId: "your-app-id"
};
```

### Environment Setup

For development, you can use Firebase emulators:

```bash
# Start Firebase emulators
npm run emulators

# The application will connect to local emulators automatically
```

## 🧪 Testing

### Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode
npm run test:watch

# Generate coverage report
npm run test:coverage
```

### Test Structure

- **Unit Tests**: Located in `tests/unit/`
- **Integration Tests**: Located in `tests/integration/`
- **Firebase Security Rules Tests**: Test Firestore security rules

### Writing Tests

Example test file:

```javascript
// tests/unit/auth.test.js
import { authSystem } from '../../src/js/utils/auth.js';

describe('Authentication System', () => {
  test('should validate email format', () => {
    expect(authSystem.validateEmail('test@example.com')).toBe(true);
    expect(authSystem.validateEmail('invalid-email')).toBe(false);
  });
});
```

## 📊 Logging and Monitoring

The system implements comprehensive logging:

### Log Categories
- **Authentication**: Login/logout events
- **Booking**: Appointment-related actions
- **Admin**: Administrative actions
- **Performance**: System performance metrics
- **Errors**: Error tracking and debugging

### Log Levels
- **ERROR**: Critical errors that need immediate attention
- **WARN**: Warning messages for potential issues
- **INFO**: General information about system operations
- **DEBUG**: Detailed debugging information (development only)

### Viewing Logs

Logs are stored in Firestore and can be viewed through:
- Firebase Console
- Admin dashboard (planned feature)
- Development console (browser dev tools)

## 🚀 Deployment

### Development Deployment

```bash
# Deploy to Firebase Hosting
npm run deploy

# Deploy only hosting
npm run deploy:hosting

# Deploy only Firestore rules
npm run deploy:firestore
```

### Production Deployment

1. **Build the project**
   ```bash
   npm run build
   ```

2. **Deploy to Firebase**
   ```bash
   firebase deploy --project production
   ```

3. **Verify deployment**
   - Check Firebase Console for successful deployment
   - Test all functionality in production environment
   - Monitor logs for any issues

### CI/CD Pipeline

Example GitHub Actions workflow (`.github/workflows/deploy.yml`):

```yaml
name: Deploy to Firebase Hosting

on:
  push:
    branches: [ main ]

jobs:
  build_and_deploy:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v2
    - name: Setup Node.js
      uses: actions/setup-node@v2
      with:
        node-version: '16'
    - name: Install dependencies
      run: npm ci
    - name: Run tests
      run: npm test
    - name: Build
      run: npm run build
    - name: Deploy to Firebase
      uses: FirebaseExtended/action-hosting-deploy@v0
      with:
        repoToken: '${{ secrets.GITHUB_TOKEN }}'
        firebaseServiceAccount: '${{ secrets.FIREBASE_SERVICE_ACCOUNT }}'
        projectId: your-project-id
```

## 🔒 Security

### Authentication Security
- Firebase Authentication for secure user management
- Role-based access control (RBAC)
- Session management with automatic timeout

### Database Security
- Firestore security rules for data protection
- Input validation and sanitization
- Protection against common web vulnerabilities

### Frontend Security
- XSS protection through proper escaping
- CSRF protection
- Secure communication with HTTPS

## 📈 Performance Optimization

### Frontend Optimization
- Lazy loading of modules
- Code splitting
- Image optimization
- CSS and JavaScript minification

### Backend Optimization
- Efficient Firestore queries with proper indexing
- Caching strategies
- Connection pooling

### Monitoring
- Performance metrics logging
- Real-time error tracking
- User experience monitoring

## 🤝 Contributing

1. **Fork the repository**
2. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Make your changes**
4. **Add tests** for new functionality
5. **Run tests and linting**
   ```bash
   npm test
   npm run lint
   ```
6. **Commit your changes**
   ```bash
   git commit -m "Add: your feature description"
   ```
7. **Push to your fork**
   ```bash
   git push origin feature/your-feature-name
   ```
8. **Create a Pull Request**

### Code Standards

- Follow ESLint configuration
- Use Prettier for code formatting
- Write meaningful commit messages
- Include tests for new features
- Update documentation as needed

## 📝 API Documentation

### Authentication API

#### Login
```javascript
authSystem.login(email, password, role)
  .then(({ user, userData }) => {
    console.log('Login successful:', userData);
  })
  .catch(error => {
    console.error('Login failed:', error.message);
  });
```

#### Registration (Students)
```javascript
authSystem.registerStudent({
  name: 'John Doe',
  email: 'john@example.com',
  password: 'password123',
  studentId: 'STU123456',
  department: 'Computer Science'
})
.then(user => {
  console.log('Registration successful:', user.uid);
})
.catch(error => {
  console.error('Registration failed:', error.message);
});
```

### Booking API

#### Create Appointment
```javascript
import { createAppointment } from './modules/student/appointment-booking.js';

createAppointment({
  teacherId: 'teacher-uid',
  date: '2024-01-15',
  time: '14:00',
  duration: 60,
  purpose: 'Project discussion',
  message: 'I would like to discuss my final project proposal.'
})
.then(appointmentId => {
  console.log('Appointment created:', appointmentId);
})
.catch(error => {
  console.error('Booking failed:', error.message);
});
```

## 📋 System Requirements

### Minimum Requirements
- **Browser**: Chrome 70+, Firefox 65+, Safari 12+, Edge 79+
- **JavaScript**: ES6+ support required
- **Internet**: Stable internet connection for real-time updates

### Recommended Requirements
- **Browser**: Latest version of modern browsers
- **Screen Resolution**: 1024x768 or higher
- **Internet**: Broadband connection for optimal performance

## 🐛 Troubleshooting

### Common Issues

1. **Firebase Connection Issues**
   ```
   Error: Firebase not initialized
   Solution: Check Firebase configuration and network connection
   ```

2. **Authentication Problems**
   ```
   Error: auth/user-not-found
   Solution: Verify email address and user registration status
   ```

3. **Permission Denied**
   ```
   Error: permission-denied
   Solution: Check Firestore security rules and user role
   ```

### Debug Mode

Enable debug mode by adding to URL:
```
?debug=true
```

This will:
- Show detailed logs in browser console
- Enable performance monitoring
- Display additional debugging information

## 📞 Support

For support and questions:

- **GitHub Issues**: [Create an issue](https://github.com/yourusername/student-teacher-appointment-system/issues)
- **Email**: your.email@example.com
- **Documentation**: Check the `docs/` folder for detailed documentation

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- Firebase team for excellent backend services
- Open source community for inspiration and resources
- Educational institutions for requirements and feedback

## 📊 Project Status

- ✅ Authentication System
- ✅ User Registration and Management
- ✅ Appointment Booking Core
- ✅ Real-time Updates
- ✅ Responsive Design
- ✅ Logging System
- ⏳ Advanced Search Features
- ⏳ Email Notifications
- ⏳ Calendar Integration
- ⏳ Mobile App

---

**Made with ❤️ for educational institutions worldwide**