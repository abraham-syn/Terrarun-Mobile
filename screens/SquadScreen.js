import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Users } from 'lucide-react-native';
import { squadAPI } from '../services/api';

export default function SquadScreen() {
    const [squads, setSquads] = useState([]);

    useEffect(() => {
        loadSquads();
    }, []);

    const loadSquads = async () => {
        try {
            const response = await squadAPI.getSquads();
            setSquads(response.data);
        } catch (error) {
            console.error('Load squads error:', error);
        }
    };

    const handleCreateSquad = async () => {
        // TODO: Show modal for squad creation
        console.log('Create squad');
    };

    return (
        <ScrollView style={styles.container}>
            <Text style={styles.title}>Run Squads</Text>

            <TouchableOpacity style={styles.createButton} onPress={handleCreateSquad}>
                <Users size={20} color="#fff" />
                <Text style={styles.createButtonText}>Create New Squad</Text>
            </TouchableOpacity>

            {squads.map((squad) => (
                <View key={squad.id} style={styles.squadCard}>
                    <View style={styles.squadHeader}>
                        <View style={styles.squadIcon}>
                            <Users size={24} color="#fff" />
                        </View>
                        <View style={styles.squadInfo}>
                            <Text style={styles.squadName}>{squad.name}</Text>
                            <Text style={styles.squadMembers}>{squad.members.length} members</Text>
                        </View>
                    </View>

                    <View style={styles.squadStats}>
                        <View style={styles.statBox}>
                            <Text style={styles.statLabel}>Territory</Text>
                            <Text style={styles.statValue}>23%</Text>
                        </View>
                        <View style={styles.statBox}>
                            <Text style={styles.statLabel}>Rank</Text>
                            <Text style={styles.statValue}>#2</Text>
                        </View>
                    </View>

                    <TouchableOpacity style={styles.detailsButton}>
                        <Text style={styles.detailsButtonText}>View Details</Text>
                    </TouchableOpacity>
                </View>
            ))}

            {squads.length === 0 && (
                <View style={styles.emptyState}>
                    <Users size={48} color="#4B5563" />
                    <Text style={styles.emptyText}>No squads yet</Text>
                    <Text style={styles.emptySubtext}>Create or join a squad to run together</Text>
                </View>
            )}
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0a0a0a',
        padding: 20,
    },
    title: {
        color: '#fff',
        fontSize: 28,
        fontWeight: 'bold',
        marginBottom: 24,
        marginTop: 40,
    },
    createButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 16,
        backgroundColor: '#7C3AED',
        borderRadius: 12,
        marginBottom: 24,
    },
    createButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    squadCard: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
    },
    squadHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    squadIcon: {
        width: 48,
        height: 48,
        borderRadius: 12,
        backgroundColor: '#7C3AED',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    squadInfo: {
        flex: 1,
    },
    squadName: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    squadMembers: {
        color: '#9CA3AF',
        fontSize: 14,
    },
    squadStats: {
        flexDirection: 'row',
        gap: 16,
    },
    statBox: {
        flex: 1,
    },
    statLabel: {
        color: '#9CA3AF',
        fontSize: 12,
        marginBottom: 4,
    },
    statValue: {
        color: '#fff',
        fontSize: 20,
        fontWeight: 'bold',
    },
    detailsButton: {
        marginTop: 16,
        padding: 12,
        backgroundColor: 'rgba(124, 58, 237, 0.2)',
        borderWidth: 1,
        borderColor: 'rgba(124, 58, 237, 0.4)',
        borderRadius: 8,
        alignItems: 'center',
    },
    detailsButtonText: {
        color: '#7C3AED',
        fontSize: 14,
        fontWeight: '600',
    },
    emptyState: {
        alignItems: 'center',
        marginTop: 60,
    },
    emptyText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginTop: 16,
    },
    emptySubtext: {
        color: '#9CA3AF',
        fontSize: 14,
        marginTop: 8,
    },
});
