import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, TouchableOpacity, Text, SafeAreaView } from 'react-native';
import MapView, { Marker, Polyline, Polygon, PROVIDER_GOOGLE } from 'react-native-maps';
import { Play, Square, Navigation } from 'lucide-react-native';
import { getCurrentLocation, startLocationTracking, stopLocationTracking, requestPermissions } from '../services/location';
import { runAPI, territoryAPI, authAPI } from '../services/api';
import UsernameSetupModal from '../components/UsernameSetupModal';
import TerritoryDetailModal from '../components/TerritoryDetailModal';

const mapStyle = [
    {
        "elementType": "geometry",
        "stylers": [
            {
                "color": "#242f3e"
            }
        ]
    },
    {
        "elementType": "labels.text.stroke",
        "stylers": [
            {
                "color": "#242f3e"
            }
        ]
    },
    {
        "elementType": "labels.text.fill",
        "stylers": [
            {
                "color": "#746855"
            }
        ]
    },
    {
        "featureType": "administrative.locality",
        "elementType": "labels.text.fill",
        "stylers": [
            {
                "color": "#d59563"
            }
        ]
    },
    {
        "featureType": "poi",
        "elementType": "labels.text.fill",
        "stylers": [
            {
                "color": "#d59563"
            }
        ]
    },
    {
        "featureType": "poi.park",
        "elementType": "geometry",
        "stylers": [
            {
                "color": "#263c3f"
            }
        ]
    },
    {
        "featureType": "poi.park",
        "elementType": "labels.text.fill",
        "stylers": [
            {
                "color": "#6b9a76"
            }
        ]
    },
    {
        "featureType": "road",
        "elementType": "geometry",
        "stylers": [
            {
                "color": "#38414e"
            }
        ]
    },
    {
        "featureType": "road",
        "elementType": "geometry.stroke",
        "stylers": [
            {
                "color": "#212a37"
            }
        ]
    },
    {
        "featureType": "road",
        "elementType": "labels.text.fill",
        "stylers": [
            {
                "color": "#9ca5b3"
            }
        ]
    },
    {
        "featureType": "road.highway",
        "elementType": "geometry",
        "stylers": [
            {
                "color": "#746855"
            }
        ]
    },
    {
        "featureType": "road.highway",
        "elementType": "geometry.stroke",
        "stylers": [
            {
                "color": "#1f2835"
            }
        ]
    },
    {
        "featureType": "road.highway",
        "elementType": "labels.text.fill",
        "stylers": [
            {
                "color": "#f3d19c"
            }
        ]
    },
    {
        "featureType": "transit",
        "elementType": "geometry",
        "stylers": [
            {
                "color": "#2f3948"
            }
        ]
    },
    {
        "featureType": "transit.station",
        "elementType": "labels.text.fill",
        "stylers": [
            {
                "color": "#d59563"
            }
        ]
    },
    {
        "featureType": "water",
        "elementType": "geometry",
        "stylers": [
            {
                "color": "#17263c"
            }
        ]
    },
    {
        "featureType": "water",
        "elementType": "labels.text.fill",
        "stylers": [
            {
                "color": "#515c6d"
            }
        ]
    },
    {
        "featureType": "water",
        "elementType": "labels.text.stroke",
        "stylers": [
            {
                "color": "#17263c"
            }
        ]
    }
];

export default function MapScreen() {
    const mapRef = useRef(null);
    const [isTracking, setIsTracking] = useState(false);
    const [currentRunId, setCurrentRunId] = useState(null);
    const [location, setLocation] = useState(null);
    const [territories, setTerritories] = useState([]);
    const [path, setPath] = useState([]);
    const [distance, setDistance] = useState(0);
    const [duration, setDuration] = useState(0);
    const [currentRegion, setCurrentRegion] = useState(null);
    const [userId, setUserId] = useState(null);
    const [userData, setUserData] = useState(null);
    const [showUsernameModal, setShowUsernameModal] = useState(false);

    // Territory Details
    const [selectedTileId, setSelectedTileId] = useState(null);
    const [tileDetails, setTileDetails] = useState(null);
    const [showTileModal, setShowTileModal] = useState(false);
    const [loadingTile, setLoadingTile] = useState(false);

    const timerRef = useRef(null);

    useEffect(() => {
        initializeLocation();

        // Fetch current user ID
        const fetchUser = async () => {
            try {
                const res = await authAPI.me();
                setUserId(res.data.id);
                setUserData(res.data);

                // Show modal if username is not final
                if (res.data.is_username_final === false) {
                    setShowUsernameModal(true);
                }
            } catch (e) {
                console.log('Error fetching user', e);
            }
        };
        fetchUser();

        // Poll for territory changes
        const interval = setInterval(() => {
            if (location) {
                fetchTerritories(location.coords.latitude, location.coords.longitude);
            }
        }, 5000);
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        if (location) {
            // Only fetch if we moved significantly? Or just rely on interval.
            // Rely on interval to avoid spamming
        }
    }, [location]);

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const initializeLocation = async () => {
        try {
            await requestPermissions();
            const loc = await getCurrentLocation();
            const region = {
                latitude: loc.coords.latitude,
                longitude: loc.coords.longitude,
                latitudeDelta: 0.002,
                longitudeDelta: 0.002,
            };
            setLocation(loc);
            if (mapRef.current) {
                mapRef.current.animateToRegion(region, 1000);
            }
            fetchTerritories(region.latitude, region.longitude);
        } catch (error) {
            console.error('Location error:', error);
        }
    };

    const fetchTerritories = async (lat, lon) => {
        try {
            if (!lat) return;
            // Pass params as object as expected by api.js
            const response = await territoryAPI.getMap({ lat, lon });
            setTerritories(response.data);
        } catch (error) {
            console.log('Error fetching tiles:', error);
        }
    };

    const startRun = async () => {
        try {
            const response = await runAPI.startRun();
            setCurrentRunId(response.data.id);
            setIsTracking(true);
            setDuration(0);
            setDistance(0);
            setPath([]);

            timerRef.current = setInterval(() => {
                setDuration(prev => prev + 1);
            }, 1000);

            await startLocationTracking(async (newLocation) => {
                setLocation(newLocation);
                setPath(prev => [...prev, newLocation.coords]);

                const coordinate = {
                    latitude: newLocation.coords.latitude,
                    longitude: newLocation.coords.longitude,
                    timestamp: new Date().toISOString(),
                    accuracy: newLocation.coords.accuracy,
                    speed: newLocation.coords.speed
                };

                await runAPI.updateLocation(response.data.id, coordinate);
            });
        } catch (error) {
            console.error('Start run error:', error);
        }
    };

    const stopRun = async () => {
        try {
            await stopLocationTracking();
            if (timerRef.current) clearInterval(timerRef.current);

            if (currentRunId) {
                await runAPI.stopRun(currentRunId);
            }
            setIsTracking(false);
            setCurrentRunId(null);
            // Refresh map one last time
            if (location) fetchTerritories(location.coords.latitude, location.coords.longitude);
        } catch (error) {
            console.error('Stop run error:', error);
        }
    };

    // Grid Overlay
    const handleTilePress = async (tileId) => {
        // If we're currently running, maybe don't open details to avoid distraction?
        // Actually, user wants to see stats.
        setSelectedTileId(tileId);
        setLoadingTile(true);
        setShowTileModal(true);
        try {
            const res = await territoryAPI.getTileDetails(tileId);
            setTileDetails(res.data);
        } catch (e) {
            console.log('Error fetching tile details', e);
        } finally {
            setLoadingTile(false);
        }
    };

    const renderGrid = () => {
        // Hide grid if zoomed out (latitudeDelta > 0.002 approx 200m viewport)
        // or if we don't know the region yet
        if (!location || !currentRegion || currentRegion.latitudeDelta > 0.002) return null;

        const { latitude, longitude } = location.coords;
        const range = 0.0005; // ~50m
        const step = 0.00005; // ~5.5m

        const lines = [];
        // Vertical
        const startLon = Math.floor((longitude - range) / step) * step;
        const endLon = Math.floor((longitude + range) / step) * step;
        for (let lo = startLon; lo <= endLon; lo += step) {
            lines.push([
                { latitude: latitude - range, longitude: lo },
                { latitude: latitude + range, longitude: lo }
            ]);
        }
        // Horizontal
        const startLat = Math.floor((latitude - range) / step) * step;
        const endLat = Math.floor((latitude + range) / step) * step;
        for (let la = startLat; la <= endLat; la += step) {
            lines.push([
                { latitude: la, longitude: longitude - range },
                { latitude: la, longitude: longitude + range }
            ]);
        }

        return lines.map((line, i) => (
            <Polyline
                key={`grid-${i}`}
                coordinates={line}
                strokeColor="rgba(255, 255, 255, 0.3)"
                strokeWidth={1}
                strokePattern={[2, 2]}
                lineDashPattern={[2, 2]}
            />
        ));
    };

    // Tiles Overlay
    const renderTiles = () => {
        return territories.map((tile) => {
            try {
                const parts = tile.tile_id.split('_');
                if (parts.length !== 3) return null;
                const lat = parseFloat(parts[1]);
                const lon = parseFloat(parts[2]);
                const size = 0.00005;

                const coords = [
                    { latitude: lat, longitude: lon },
                    { latitude: lat + size, longitude: lon },
                    { latitude: lat + size, longitude: lon + size },
                    { latitude: lat, longitude: lon + size }
                ];

                const isMine = userId && tile.owner_id === userId;
                const fillColor = isMine
                    ? 'rgba(147, 51, 234, 0.3)'
                    : 'rgba(107, 114, 128, 0.3)';

                return (
                    <Polygon
                        key={tile.tile_id}
                        coordinates={coords}
                        fillColor={isMine ? 'rgba(124, 58, 237, 0.4)' : 'rgba(75, 85, 99, 0.4)'}
                        strokeWidth={0}
                        tappable={true}
                        onPress={() => handleTilePress(tile.tile_id)}
                    />
                );
            } catch (e) {
                return null;
            }
        });
    };

    return (
        <View style={styles.container}>
            <MapView
                ref={mapRef}
                style={styles.map}
                provider={PROVIDER_GOOGLE}
                customMapStyle={mapStyle}
                initialRegion={{
                    latitude: 6.5244,
                    longitude: 3.3792,
                    latitudeDelta: 0.002,
                    longitudeDelta: 0.002,
                }}
                showsUserLocation={false}
                onRegionChangeComplete={setCurrentRegion}
            >
                {renderGrid()}
                {renderTiles()}

                {/* path.length > 0 && (
                    <Polyline
                        coordinates={path}
                        strokeColor="#7C3AED"
                        strokeWidth={4}
                    />
                ) */}

                {location && (
                    <Marker coordinate={location.coords}>
                        <View style={styles.runnerMarker}>
                            <View style={styles.runnerDot} />
                        </View>
                    </Marker>
                )}
            </MapView>

            <SafeAreaView style={styles.uiContainer} pointerEvents="box-none">
                {/* Header */}
                <View style={styles.header}>
                    <View style={styles.statsCard}>
                        <Text style={styles.statsLabel}>CITY RANK</Text>
                        <Text style={styles.statsValue}>#12</Text>
                    </View>
                    <View style={styles.statsCard}>
                        <Text style={styles.statsLabel}>TERRITORY</Text>
                        <Text style={styles.statsValue}>0.05%</Text>
                    </View>
                </View>

                {/* Bottom Controls */}
                <View style={styles.bottomControls}>
                    {!isTracking ? (
                        <TouchableOpacity
                            style={styles.startButton}
                            onPress={startRun}
                        >
                            <Play fill="#fff" size={32} color="#fff" />
                            <Text style={styles.startButtonText}>START RUN</Text>
                        </TouchableOpacity>
                    ) : (
                        <View style={styles.activeRunControls}>
                            <View style={styles.runStats}>
                                <View>
                                    <Text style={styles.runMetricLabel}>DISTANCE</Text>
                                    <Text style={styles.runMetricValue}>{distance.toFixed(2)} km</Text>
                                </View>
                                <View>
                                    <Text style={styles.runMetricLabel}>TIME</Text>
                                    <Text style={styles.runMetricValue}>{formatTime(duration)}</Text>
                                </View>
                            </View>
                            <TouchableOpacity
                                style={styles.stopButton}
                                onPress={stopRun}
                            >
                                <Square fill="#fff" size={24} color="#fff" />
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            </SafeAreaView>

            <UsernameSetupModal
                visible={showUsernameModal}
                currentUsername={userData?.username}
                onSave={(updatedUser) => {
                    setUserData(updatedUser);
                    setShowUsernameModal(false);
                }}
            />

            <TerritoryDetailModal
                visible={showTileModal}
                tileId={selectedTileId}
                details={tileDetails}
                loading={loadingTile}
                onClose={() => {
                    setShowTileModal(false);
                    setTileDetails(null);
                }}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    map: {
        flex: 1,
    },
    uiContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        justifyContent: 'space-between',
        padding: 16,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 16,
    },
    statsCard: {
        backgroundColor: 'rgba(0,0,0,0.8)',
        borderRadius: 12,
        padding: 12,
        minWidth: 100,
        alignItems: 'center',
    },
    statsLabel: {
        color: '#9CA3AF',
        fontSize: 10,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    statsValue: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    bottomControls: {
        alignItems: 'center',
        marginBottom: 32,
    },
    startButton: {
        backgroundColor: '#7C3AED',
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 32,
        paddingVertical: 16,
        borderRadius: 32,
        gap: 12,
        shadowColor: '#7C3AED',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.5,
        shadowRadius: 16,
        elevation: 8,
    },
    startButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    activeRunControls: {
        width: '100%',
        backgroundColor: 'rgba(0,0,0,0.9)',
        borderRadius: 24,
        padding: 24,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    runStats: {
        flex: 1,
        flexDirection: 'row',
        gap: 24,
    },
    runMetricLabel: {
        color: '#9CA3AF',
        fontSize: 12,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    runMetricValue: {
        color: '#fff',
        fontSize: 24,
        fontWeight: 'bold',
        fontVariant: ['tabular-nums'],
    },
    stopButton: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: '#DC2626',
        justifyContent: 'center',
        alignItems: 'center',
    },
    runnerMarker: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(124, 58, 237, 0.3)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    runnerDot: {
        width: 16,
        height: 16,
        borderRadius: 8,
        backgroundColor: '#7C3AED',
        borderWidth: 2,
        borderColor: '#fff',
    }
});
