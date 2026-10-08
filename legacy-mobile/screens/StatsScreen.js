import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { territoryAPI } from '../services/api';

export default function StatsScreen() {
    const [stats, setStats] = useState({
        user_tiles: 0,
        squad_tiles: 0,
        total_strength: 0,
        city_rank: 0,
        territory_percentage: 0
    });

    useEffect(() => {
        loadStats();
    }, []);

    const loadStats = async () => {
        try {
            const response = await territoryAPI.getStats();
            setStats(response.data);
        } catch (error) {
            console.error('Load stats error:', error);
        }
    };

    const statCards = [
        { label: 'Total Distance', value: '245.7 km', change: '+12%' },
        { label: 'Territory Owned', value: `${stats.territory_percentage.toFixed(1)}%`, change: '+5%' },
        { label: 'Tiles Claimed', value: stats.user_tiles.toString(), change: '+156' },
        { label: 'City Rank', value: `#${stats.city_rank}`, change: '↑3' }
    ];

    const weeklyData = [40, 65, 45, 80, 55, 90, 70];
    const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

    return (
        <ScrollView style={styles.container}>
            <Text style={styles.title}>Your Stats</Text>

            <View style={styles.statsGrid}>
                {statCards.map((stat, index) => (
                    <View key={index} style={styles.statCard}>
                        <Text style={styles.statLabel}>{stat.label}</Text>
                        <Text style={styles.statValue}>{stat.value}</Text>
                        <Text style={styles.statChange}>{stat.change}</Text>
                    </View>
                ))}
            </View>

            <View style={styles.chartCard}>
                <Text style={styles.chartTitle}>Weekly Activity</Text>
                <View style={styles.chart}>
                    {weeklyData.map((height, index) => (
                        <View key={index} style={styles.barContainer}>
                            <View style={[styles.bar, { height: `${height}%` }]} />
                            <Text style={styles.dayLabel}>{days[index]}</Text>
                        </View>
                    ))}
                </View>
            </View>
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
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 16,
        marginBottom: 24,
    },
    statCard: {
        width: '47%',
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: 12,
        padding: 16,
    },
    statLabel: {
        color: '#9CA3AF',
        fontSize: 12,
        marginBottom: 8,
    },
    statValue: {
        color: '#fff',
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    statChange: {
        color: '#10B981',
        fontSize: 12,
        fontWeight: '600',
    },
    chartCard: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: 16,
        padding: 20,
    },
    chartTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 16,
    },
    chart: {
        height: 200,
        flexDirection: 'row',
        alignItems: 'flex-end',
        gap: 8,
    },
    barContainer: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'flex-end',
    },
    bar: {
        width: '100%',
        backgroundColor: '#7C3AED',
        borderTopLeftRadius: 4,
        borderTopRightRadius: 4,
    },
    dayLabel: {
        color: '#9CA3AF',
        fontSize: 10,
        marginTop: 8,
    },
});
