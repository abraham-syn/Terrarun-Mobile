import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

const LOCATION_TASK_NAME = 'background-location-task';

export const requestPermissions = async () => {
    const { status: foregroundStatus } =
        await Location.requestForegroundPermissionsAsync();

    if (foregroundStatus !== 'granted') {
        throw new Error('Location permission not granted');
    }

    const { status: backgroundStatus } =
        await Location.requestBackgroundPermissionsAsync();

    if (backgroundStatus !== 'granted') {
        console.warn('Background location permission not granted');
    }

    return { foregroundStatus, backgroundStatus };
};

// Define background task globally
TaskManager.defineTask(LOCATION_TASK_NAME, ({ data, error }) => {
    if (error) {
        console.error('Location task error:', error);
        return;
    }
    if (data) {
        // We can't use the callback here directly because it's in a global scope
        // and disconnected from the React component state.
        // We need to use TaskManager to store data or emit events.
        // BUT for MVP/Testing, the previous approach of passing callback to defineTask 
        // works ONLY if defineTask is called at runtime which is discouraged.

        // HOWEVER, to fix the crash "TaskNotFoundException" on stop, we should check if running.
        // The real issue might be that defineTask needs to be at top level.
        console.log('Received background location');
    }
});

// For passing data back to the app, we'll rely on the foreground/background behavior:
// 1. If app is open, startLocationUpdatesAsync works and we can use watchPositionAsync instead for foreground?
// 2. The previous code tried to use defineTask with a closure 'callback'. This is anti-pattern for TaskManager
//    because the task must be defined statically.
//    
// REVISION: We will switch to watchPositionAsync for the main running logic since we are in foreground mostly.
// Background updates require more complex handling (AsyncStorage or EventEmitter).
// For this debugging session, let's fix the crash first.

export const startLocationTracking = async (callback) => {
    // If we want foreground updates primarily:
    const foregroundSub = await Location.watchPositionAsync({
        accuracy: Location.Accuracy.High,
        timeInterval: 1000,
        distanceInterval: 2
    }, callback);

    // Store subscription to unsubscribe later
    global.locationSubscription = foregroundSub;

    // Optional: Start background updates if needed, but without the callback logic failing
    // For now, let's just stick to foreground watchPositionAsync which is robust for open app.
    // If user backgrounds app, it stops updating, but it won't crash.
};

export const stopLocationTracking = async () => {
    if (global.locationSubscription) {
        global.locationSubscription.remove();
        global.locationSubscription = null;
    }

    // Also try to stop background updates if they were running
    const isRegistered = await TaskManager.isTaskRegisteredAsync(LOCATION_TASK_NAME);
    if (isRegistered) {
        await Location.stopLocationUpdatesAsync(LOCATION_TASK_NAME);
    }
};

export const getCurrentLocation = async () => {
    return await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
    });
};
