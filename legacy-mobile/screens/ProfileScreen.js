import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Users, Trophy, Zap } from 'lucide-react-native';

import { AuthContext } from '../context/AuthContext';
import { authAPI } from '../services/api';

export default function ProfileScreen() {
    const { signOut } = React.useContext(AuthContext);
    const [user, setUser] = React.useState(null);
    const achievements = ['🏆', '⚡', '🔥', '💪', '🎯'];
    const profileItems = [
        { icon: Users, label: 'Squads', value: user?.squads?.length || '0' },
        { icon: Trophy, label: 'Rank', value: '#12' },
        { icon: Zap, label: 'Streak', value: '7 days' },
    ];

    React.useEffect(() => {
        loadProfile();
    }, []);

    const loadProfile = async () => {
        try {
            const res = await authAPI.me();
            setUser(res.data);
        } catch (e) {
            console.log(e);
        }
    };

    return (
        <ScrollView style={styles.container}>
            <View style={styles.header}>
                <View style={styles.avatar}>
                    <Text style={styles.avatarEmoji}>👤</Text>
                </View>
                <Text style={styles.username}>{user?.username || 'Loading...'}</Text>
                <Text style={styles.location}>{user?.email}</Text>
            </View>

            <View style={styles.achievementsCard}>
                <Text style={styles.sectionTitle}>Achievements</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.achievementsList}>
                    {achievements.map((emoji, index) => (
                        <View key={index} style={styles.achievementBadge}>
                            <Text style={styles.achievementEmoji}>{emoji}</Text>
                        </View>
                    ))}
                </ScrollView>
            </View>

            {profileItems.map((item, index) => {
                const Icon = item.icon;
                return (
                    <View key={index} style={styles.profileItem}>
                        <Icon size={20} color="#7C3AED" />
                        <Text style={styles.itemLabel}>{item.label}</Text>
                        <Text style={styles.itemValue}>{item.value}</Text>
                    </View>
                );
            })}

            <TouchableOpacity style={styles.signOutButton} onPress={signOut}>
                <Text style={styles.signOutText}>Sign Out</Text>
            </TouchableOpacity>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#0a0a0a',
        padding: 20,
    },
    header: {
        alignItems: 'center',
        marginTop: 40,
        marginBottom: 32,
    },
    avatar: {
        width: 96,
        height: 96,
        borderRadius: 48,
        backgroundColor: '#7C3AED',
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    avatarEmoji: {
        fontSize: 36,
    },
    username: {
        color: '#fff',
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 4,
    },
    location: {
        color: '#9CA3AF',
        fontSize: 14,
    },
    achievementsCard: {
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
    },
    sectionTitle: {
        color: '#fff',
        fontSize: 16,
        fontWeight: 'bold',
        marginBottom: 16,
    },
    achievementsList: {
        flexDirection: 'row',
    },
    achievementBadge: {
        width: 64,
        height: 64,
        borderRadius: 12,
        backgroundColor: 'rgba(124, 58, 237, 0.2)',
        borderWidth: 1,
        borderColor: 'rgba(124, 58, 237, 0.4)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 12,
    },
    achievementEmoji: {
        fontSize: 28,
    },
    profileItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: 'rgba(255,255,255,0.05)',
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.1)',
        borderRadius: 12,
        padding: 16,
        marginBottom: 12,
    },
    itemLabel: {
        flex: 1,
        color: '#fff',
        fontSize: 16,
        marginLeft: 12,
    },
    itemValue: {
        color: '#9CA3AF',
        fontSize: 14,
    },
    signOutButton: {
        marginTop: 24,
        padding: 16,
        backgroundColor: 'rgba(220, 38, 38, 0.2)',
        borderWidth: 1,
        borderColor: 'rgba(220, 38, 38, 0.4)',
        borderRadius: 12,
        alignItems: 'center',
    },
    signOutText: {
        color: '#DC2626',
        fontSize: 16,
        fontWeight: '600',
    },
});
