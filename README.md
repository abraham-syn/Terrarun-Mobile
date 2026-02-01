# TerraRun Mobile App

React Native Expo mobile application for the TerraRun territory-control running game.

## Features

- **Live Map**: Real-time territory visualization with hex grid tiles
- **GPS Tracking**: Background location tracking during runs
- **Run Sessions**: Start/stop runs with live statistics
- **Squad Management**: Create and join squads for cooperative play
- **Statistics**: Personal stats, leaderboards, and activity charts
- **Profile**: User profile with achievements and settings

## Prerequisites

- Node.js 18+ and npm/yarn
- Expo CLI: `npm install -g expo-cli`
- Expo Go app on your phone (iOS/Android)
- Backend server running (see backend/README.md)

## Installation

```bash
# Install dependencies
npm install
# or
yarn install
```

## Configuration

Update the API URL in `services/api.js`:

- **Android Emulator**: `http://10.0.2.2:8000`
- **iOS Simulator**: `http://localhost:8000`
- **Physical Device**: Use your computer's local IP (e.g., `http://192.168.1.100:8000`)
- **Production**: Update to your production API URL

## Run App

```bash
# Start Expo development server
npm start
# or
expo start

# Scan QR code with Expo Go app on your phone
# Or press 'a' for Android emulator, 'i' for iOS simulator
```

## Project Structure

```
mobile/
├── App.js                 # Main app entry with navigation
├── app.json              # Expo configuration
├── package.json          # Dependencies
├── screens/              # App screens
│   ├── MapScreen.js      # Live map with run controls
│   ├── SquadScreen.js    # Squad management
│   ├── StatsScreen.js    # Territory statistics
│   └── ProfileScreen.js  # User profile
├── services/             # API and location services
│   ├── api.js           # Backend API integration
│   └── location.js      # GPS tracking service
└── assets/              # App icons and splash screens
```

## Permissions

The app requires the following permissions:

### iOS
- Location When In Use
- Location Always (for background tracking)

### Android
- ACCESS_FINE_LOCATION
- ACCESS_COARSE_LOCATION
- ACCESS_BACKGROUND_LOCATION

Permissions are requested automatically when you start a run.

## Features Guide

### Starting a Run
1. Open the Map screen
2. Grant location permissions if prompted
3. Tap the purple "Start Run" button
4. Run through your city to claim territory
5. Tap the red "Stop Run" button when finished

### Territory Mechanics
- **Purple tiles**: Your territory
- **Blue tiles**: Other players' territory
- **Gray tiles**: Unclaimed territory

### Squads
1. Go to Squad screen
2. Tap "Create New Squad"
3. Invite friends to join
4. Run together to claim shared territory

### Statistics
- View your total distance, territory owned, and city rank
- Track weekly activity
- Monitor tile claims and defenses

## Troubleshooting

### Location not updating
- Ensure location permissions are granted
- Check that GPS is enabled on your device
- Try restarting the app

### Cannot connect to backend
- Verify backend server is running
- Check API_BASE_URL in `services/api.js`
- Ensure your device is on the same network (for local development)

### App crashes on start
- Clear Expo cache: `expo start -c`
- Reinstall dependencies: `rm -rf node_modules && npm install`

## Building for Production

### iOS

```bash
# Install EAS CLI
npm install -g eas-cli

# Configure
eas build:configure

# Build
eas build --platform ios

# Submit to App Store
eas submit --platform ios
```

### Android

```bash
# Build
eas build --platform android

# Submit to Google Play
eas submit --platform android
```

## Development Tips

- Use `__DEV__` flag to detect development mode
- Test on both iOS and Android
- Use Expo Go for rapid development
- Build standalone apps for production testing

## License

MIT
