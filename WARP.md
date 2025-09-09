# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Architecture Overview

This is a full-stack civic issue reporting application built as a monorepo with two main applications:

### Monorepo Structure
- **Root**: npm workspace manager with concurrent script orchestration
- **apps/client**: React + Vite frontend with Tailwind CSS, routing, and theme support
- **apps/server**: Express.js REST API with in-memory data storage

### Key Architectural Patterns

**Frontend (React + Vite)**:
- Component-based architecture with hooks for state management
- Context-driven theming system (`ThemeContext.jsx`)
- Centralized app logic via custom hook (`useCivicApp.js`)
- React Router for navigation between report/issues pages
- Toast notification system for user feedback

**Backend (Express.js)**:
- RESTful API with in-memory storage (Maps for issues and user stats)
- Gamification system with points, badges, and user statistics
- Intelligent duplicate detection using geographic proximity and text similarity
- AI-powered categorization with Hugging Face API + keyword fallback
- Community verification and voting system

**Core Data Flow**:
- Issues stored with geographic coordinates, severity levels, and community engagement metrics
- Users earn points through reporting (10pts), verification (2pts), and voting (1pt)
- Duplicate detection prevents spam using location radius (15m) and text similarity (60% threshold)
- Status progression: open → verified → resolved based on community engagement

## Common Development Commands

### Development Workflow
```powershell
# Start both client and server in development mode
npm run dev

# Start individual services
npm run dev:client    # Vite dev server on port 5173
npm run dev:server    # Express server with nodemon on port 4000
```

### Client Commands
```powershell
# Navigate to client workspace
cd apps/client

# Development server
npm run dev

# Production build
npm run build

# ESLint
npm run lint

# Preview production build
npm run preview
```

### Server Commands
```powershell
# Navigate to server workspace
cd apps/server

# Development with auto-restart
npm run dev

# Production start
npm start
```

## Environment Configuration

### Server Environment Variables
Create `apps/server/.env`:
```
PORT=4000
HF_TOKEN=your_huggingface_token_here    # Optional: for AI categorization
DUP_RADIUS_METERS=15                    # Duplicate detection radius
```

### Client Environment Variables
Create `apps/client/.env`:
```
VITE_API_BASE=http://localhost:4000     # Backend API base URL
```

## Testing Single Features

### Test API Endpoints
```powershell
# Test issue creation
curl -X POST http://localhost:4000/api/issues -H "Content-Type: application/json" -d "{\"title\":\"Test Issue\",\"latitude\":40.7128,\"longitude\":-74.0060,\"userId\":\"test-user\"}"

# Test categorization
curl -X POST http://localhost:4000/api/categorize -H "Content-Type: application/json" -d "{\"title\":\"Broken streetlight\",\"description\":\"The light is flickering\"}"

# Get user stats
curl http://localhost:4000/api/users/demo-user/stats
```

### Component Development
- Individual pages are in `apps/client/src/components/`
- Hooks are in `apps/client/src/hooks/`
- Context providers in `apps/client/src/contexts/`
- Test specific components by navigating to routes: `/` (report) or `/issues` (view)

## Key Implementation Details

### Duplicate Detection Algorithm
The server implements sophisticated duplicate detection in `findDuplicate()` using:
- Geographic proximity (configurable radius in meters)
- Text similarity via Jaccard similarity on tokenized titles
- Same photo detection via URL comparison
- Combined scoring with 60% similarity threshold

### Gamification System
- Points: Report new issue (10), Report duplicate (5), Verify issue (2), Vote (1)
- Badges: First Reporter (1 report), Pro Reporter (10 reports), Community Helper (5 verifications), Civic Champion (500 points)
- User stats tracked per userId with in-memory persistence

### AI Categorization Pipeline
1. Try Hugging Face BART-MNLI model if `HF_TOKEN` is set
2. Fallback to keyword-based categorization using predefined mappings
3. Categories: pothole, streetlight_outage, graffiti, trash, vandalism, flooding, noise, parking, other

### State Management Pattern
The frontend uses a centralized state pattern via `useCivicApp` hook that manages:
- API communication
- User ID and statistics
- Toast notifications
- Environment configuration

This architecture enables rapid development of civic engagement features while maintaining clean separation between presentation and business logic layers.
