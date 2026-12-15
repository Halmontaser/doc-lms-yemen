import React, { useRef } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator, Platform, Image } from 'react-native';
import * as Haptics from 'expo-haptics';

interface NativeHeaderProps {
  isConnected: boolean | null;
  isSyncing: boolean;
  pendingSyncCount: number;
  points: number;
  onOpenOfflineSheet: () => void;
  onOpenPrivacySettings?: () => void;
  onSyncPress?: () => void;
  onOpenDiagnostics?: () => void;
  onOpenInfo?: () => void;
}

export const NativeHeader: React.FC<NativeHeaderProps> = ({
  isConnected,
  isSyncing,
  pendingSyncCount,
  points,
  onOpenOfflineSheet,
  onOpenPrivacySettings,
  onSyncPress,
  onOpenDiagnostics,
  onOpenInfo,
}) => {
  const tapCountRef = useRef(0);
  const lastTapTimeRef = useRef(0);

  const handleOfflinePress = () => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    } catch {}
    onOpenOfflineSheet();
  };

  const handleSyncPress = () => {
    try {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch {}
    onSyncPress?.();
  };

  const handleStatusPillPress = () => {
    const now = Date.now();
    if (now - lastTapTimeRef.current < 600) {
      tapCountRef.current += 1;
    } else {
      tapCountRef.current = 1;
    }
    lastTapTimeRef.current = now;

    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      try {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      } catch {}
      onOpenDiagnostics?.();
    }
  };

  return (
    <View style={styles.headerContainer}>
      {/* Left: Storage Manager & Quick Privacy/Account Deletion Controls */}
      <View style={styles.leftControls}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={handleOfflinePress}
          activeOpacity={0.7}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          accessibilityLabel="إدارة التخزين غير المتصل"
        >
          <Text style={styles.buttonIcon}>💾</Text>
        </TouchableOpacity>
        {onOpenPrivacySettings && (
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              onOpenPrivacySettings();
            }}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="الخصوصية وحذف الحساب"
          >
            <Text style={styles.buttonIcon}>🛡️</Text>
          </TouchableOpacity>
        )}
        {onOpenInfo && (
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {
              try {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              } catch {}
              onOpenInfo();
            }}
            activeOpacity={0.7}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityLabel="التقييم والمعلومات والتواصل"
          >
            <Text style={styles.buttonIcon}>⭐</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Center: Live Connectivity & Sync Status Pill (Tap offline to open saved lessons; 3-Tap or Long Press for Diagnostics) */}
      <TouchableOpacity
        style={[
          styles.statusPill,
          isConnected === false && {
            backgroundColor: '#0f2942',
            borderColor: '#38bdf8',
          },
        ]}
        onPress={() => {
          if (isConnected === false) {
            handleOfflinePress();
            return;
          }
          handleStatusPillPress();
        }}
        onLongPress={() => {
          try {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          } catch {}
          onOpenDiagnostics?.();
        }}
        activeOpacity={0.8}
        accessibilityLabel="حالة الاتصال والتشخيص"
      >
        <View
          style={[
            styles.statusDot,
            { backgroundColor: isConnected ? '#10b981' : '#38bdf8' },
          ]}
        />
        <Text
          style={[
            styles.statusLabel,
            isConnected === false && { color: '#bae6fd' },
          ]}
        >
          {isConnected ? 'متصل' : 'وضع الأوفلاين'}
        </Text>

        {isSyncing ? (
          <View style={styles.syncIndicator}>
            <ActivityIndicator size="small" color="#38bdf8" />
            <Text style={styles.syncText}>مزامنة...</Text>
          </View>
        ) : pendingSyncCount > 0 ? (
          <TouchableOpacity
            style={styles.pendingBadge}
            onPress={handleSyncPress}
            activeOpacity={0.7}
          >
            <Text style={styles.pendingText}>🔄 {pendingSyncCount}</Text>
          </TouchableOpacity>
        ) : null}
      </TouchableOpacity>

      {/* Right: LMS Brand Logo + Gamification Points Chip */}
      <View style={styles.rightControls}>
        <View style={styles.pointsChip}>
          <Text style={styles.pointsIcon}>⭐</Text>
          <Text style={styles.pointsValue}>{points}</Text>
          <Text style={styles.pointsLabel}>نقطة</Text>
        </View>
        <View style={styles.brandBadge} accessibilityLabel="شعار المدرسة الرقمية الذكية">
          <Image
            source={require('../assets/icon.png')}
            style={styles.brandLogo}
            resizeMode="contain"
          />
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  headerContainer: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    backgroundColor: '#0a1628',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
    zIndex: 20,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  leftControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  buttonIcon: {
    fontSize: 18,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0f172a',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1e293b',
    gap: 7,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLabel: {
    color: '#e2e8f0',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: Platform.OS === 'android' ? 'sans-serif-medium' : 'System',
  },
  syncIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 6,
    gap: 4,
  },
  syncText: {
    color: '#38bdf8',
    fontSize: 11,
    fontWeight: '500',
  },
  pendingBadge: {
    backgroundColor: '#38bdf8',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
    marginLeft: 4,
  },
  pendingText: {
    color: '#020617',
    fontSize: 10,
    fontWeight: 'bold',
  },
  pointsChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#172554',
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1d4ed8',
    gap: 4,
  },
  pointsIcon: {
    fontSize: 13,
  },
  pointsValue: {
    color: '#facc15',
    fontSize: 12,
    fontWeight: 'bold',
  },
  pointsLabel: {
    color: '#93c5fd',
    fontSize: 10,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#1e293b',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandLogo: {
    width: 28,
    height: 28,
    borderRadius: 6,
  },
});
