import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ActivityIndicator } from 'react-native';
import { User, MapPin, Clock, Zap, X } from 'lucide-react-native';

export default function TerritoryDetailModal({ visible, onClose, tileId, details, loading }) {
    if (!visible) return null;

    const formatDuration = (seconds) => {
        if (!seconds) return '0s';
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
    };

    const formatDate = (dateStr) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={styles.overlay}>
                <View style={styles.card}>
                    <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                        <X size={24} color="#9CA3AF" />
                    </TouchableOpacity>

                    <View style={styles.header}>
                        <View style={styles.iconContainer}>
                            <MapPin size={32} color="#7C3AED" />
                        </View>
                        <Text style={styles.title}>Territory Info</Text>
                        <Text style={styles.subtitle}>{tileId}</Text>
                    </View>

                    {loading ? (
                        <View style={styles.loader}>
                            <ActivityIndicator size="large" color="#7C3AED" />
                        </View>
                    ) : details ? (
                        <View style={styles.content}>
                            <View style={styles.statRow}>
                                <User size={20} color="#7C3AED" />
                                <View style={styles.statInfo}>
                                    <Text style={styles.statLabel}>Owner</Text>
                                    <Text style={styles.statValue}>{details.owner_name}</Text>
                                </View>
                            </View>

                            <View style={styles.statRow}>
                                <Zap size={20} color="#EAB308" />
                                <View style={styles.statInfo}>
                                    <Text style={styles.statLabel}>Territory Strength</Text>
                                    <Text style={styles.statValue}>{details.strength}%</Text>
                                </View>
                            </View>

                            {details.run ? (
                                <>
                                    <View style={styles.divider} />
                                    <Text style={styles.sectionTitle}>Conquest Stats</Text>

                                    <View style={styles.runStatsGrid}>
                                        <View style={styles.runStatItem}>
                                            <Text style={styles.runStatLabel}>Distance</Text>
                                            <Text style={styles.runStatValue}>{(details.run.distance / 1000).toFixed(2)} km</Text>
                                        </View>
                                        <View style={styles.runStatItem}>
                                            <Text style={styles.runStatLabel}>Time</Text>
                                            <Text style={styles.runStatValue}>{formatDuration(details.run.duration)}</Text>
                                        </View>
                                    </View>

                                    <View style={styles.timeRow}>
                                        <Clock size={14} color="#9CA3AF" />
                                        <Text style={styles.timeText}>Conquered on {formatDate(details.run.conquered_at)}</Text>
                                    </View>
                                </>
                            ) : (
                                <Text style={styles.noRunText}>No run data available for this conquest.</Text>
                            )}
                        </View>
                    ) : (
                        <Text style={styles.errorText}>Failed to load territory details.</Text>
                    )}

                    <TouchableOpacity style={styles.actionButton} onPress={onClose}>
                        <Text style={styles.actionButtonText}>Close</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.7)',
        justifyContent: 'center',
        padding: 20,
    },
    card: {
        backgroundColor: '#111827',
        borderRadius: 24,
        padding: 24,
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
        elevation: 10,
    },
    closeButton: {
        position: 'absolute',
        top: 20,
        right: 20,
        zIndex: 10,
    },
    header: {
        alignItems: 'center',
        marginBottom: 24,
    },
    iconContainer: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: 'rgba(124, 58, 237, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#fff',
    },
    subtitle: {
        fontSize: 12,
        color: '#6B7280',
        marginTop: 4,
    },
    content: {
        marginBottom: 24,
    },
    statRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.05)',
        padding: 16,
        borderRadius: 16,
        marginBottom: 12,
    },
    statInfo: {
        marginLeft: 16,
    },
    statLabel: {
        fontSize: 12,
        color: '#9CA3AF',
    },
    statValue: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#fff',
    },
    divider: {
        height: 1,
        backgroundColor: 'rgba(255,255,255,0.1)',
        marginVertical: 16,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#fff',
        marginBottom: 12,
    },
    runStatsGrid: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 16,
    },
    runStatItem: {
        flex: 1,
        backgroundColor: 'rgba(255,255,255,0.03)',
        padding: 12,
        borderRadius: 12,
        marginHorizontal: 4,
    },
    runStatLabel: {
        fontSize: 10,
        color: '#9CA3AF',
        marginBottom: 4,
    },
    runStatValue: {
        fontSize: 14,
        fontWeight: '600',
        color: '#fff',
    },
    timeRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
    },
    timeText: {
        fontSize: 12,
        color: '#9CA3AF',
        marginLeft: 6,
    },
    noRunText: {
        color: '#9CA3AF',
        textAlign: 'center',
        fontStyle: 'italic',
        marginTop: 8,
    },
    loader: {
        padding: 40,
        alignItems: 'center',
    },
    errorText: {
        color: '#EF4444',
        textAlign: 'center',
        marginBottom: 24,
    },
    actionButton: {
        backgroundColor: 'rgba(243, 244, 246, 0.05)',
        padding: 16,
        borderRadius: 16,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
    },
    actionButtonText: {
        color: '#fff',
        fontWeight: '600',
    },
});
