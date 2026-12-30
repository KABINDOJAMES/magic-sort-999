// src/components/SettingsScreen.js
import React from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const FALLBACK_PACKAGE = 'com.anotech.magicsort999';
const PRIVACY_POLICY_URL = 'https://bk.anotechdigital.com/magicsort/privacy.html';
const TERMS_URL = 'https://bk.anotechdigital.com/magicsort/termsandservices.html';
const DEVELOPER_URL = 'https://anotechdigital.com/pricing';

export default function SettingsScreen({
  soundEnabled,
  vibrationEnabled,
  stats,
  highestLevel,
  currentLevel,
  completedCount,
  trophyCount,
  totalTrophies,
  maxLevel = 999,
  onToggleSound,
  onToggleVibration,
  onRated,
  onJumpLevel,
  onResetStats,
  onBack,
}) {
  const insets = useSafeAreaInsets();
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';
  const packageName = Constants.expoConfig?.android?.package ?? FALLBACK_PACKAGE;
  const playStoreUrl = `https://play.google.com/store/apps/details?id=${packageName}`;

  const handleOpenLink = async (url) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('Unable to Open Link', `Could not open ${url}`);
      }
    } catch {
      Alert.alert('Connection Error', 'Please check your internet connection and try again.');
    }
  };

  const handleRateUs = async () => {
    try {
      const marketUrl = `market://details?id=${packageName}`;
      const canOpen = await Linking.canOpenURL(marketUrl);
      await Linking.openURL(canOpen ? marketUrl : playStoreUrl);
      onRated?.();
    } catch {
      Alert.alert('Rate Liquid & Marble Sort', 'Thank you for supporting Liquid & Marble Sort!');
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `I cleared ${completedCount}/${maxLevel} levels in Liquid & Marble Sort offline! Can you beat Level ${highestLevel}?\n${playStoreUrl}`,
      });
    } catch {
      // Cancelled by user
    }
  };

  const confirmReset = () => {
    Alert.alert(
      'Reset Statistics & Progress',
      'This clears all unlocked levels, opened markers, trophies, coins, and lifetime records back to Level 1. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Reset Everything', style: 'destructive', onPress: onResetStats },
      ]
    );
  };

  return (
    <View style={[styles.wrapper, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={onBack}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          hitSlop={8}
        >
          <Ionicons name="arrow-back" size={18} color="#F8FAFC" />
          <Text style={styles.backText}>Back</Text>
        </Pressable>

        <Text style={styles.title}>Settings</Text>

        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(36, insets.bottom + 24) }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Gameplay Preferences */}
        <Text style={styles.sectionHeader}>GAMEPLAY</Text>
        <View style={styles.card}>
          <View style={styles.row}>
            <View style={styles.rowTextWrap}>
              <View style={styles.titleRow}>
                <Ionicons name="volume-high-outline" size={18} color="#22D3EE" />
                <Text style={styles.rowTitle}>Sound Effects</Text>
              </View>
              <Text style={styles.rowSub}>
                Water pours, ball drops, dissolve chimes, and win fanfare
              </Text>
            </View>
            <Switch
              value={soundEnabled}
              onValueChange={onToggleSound}
              trackColor={{ false: '#1E3A5F', true: '#10B981' }}
              thumbColor="#F8FAFC"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.row}>
            <View style={styles.rowTextWrap}>
              <View style={styles.titleRow}>
                <Ionicons name="phone-portrait-outline" size={18} color="#FBBF24" />
                <Text style={styles.rowTitle}>Haptics & Vibration</Text>
              </View>
              <Text style={styles.rowSub}>
                Tactile lift ticks, clear pops, and milestone bursts
              </Text>
            </View>
            <Switch
              value={vibrationEnabled}
              onValueChange={onToggleVibration}
              trackColor={{ false: '#1E3A5F', true: '#10B981' }}
              thumbColor="#F8FAFC"
            />
          </View>
        </View>

        {/* Records & Stats */}
        <Text style={styles.sectionHeader}>RECORDS</Text>
        <View style={styles.card}>
          <View style={styles.statsHeader}>
            <View style={styles.titleRow}>
              <Ionicons name="stats-chart" size={18} color="#FBBF24" />
              <Text style={styles.rowTitle}>Lifetime Statistics</Text>
            </View>
          </View>

          <View style={styles.statGrid}>
            <View style={styles.statBox}>
              <Text style={[styles.statVal, styles.goldText]}>{completedCount}</Text>
              <Text style={styles.statLbl}>Cleared</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{highestLevel}</Text>
              <Text style={styles.statLbl}>Frontier</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>
                {trophyCount}/{totalTrophies}
              </Text>
              <Text style={styles.statLbl}>Trophies</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{stats.totalPours}</Text>
              <Text style={styles.statLbl}>Pours</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <Pressable
            onPress={confirmReset}
            style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          >
            <View style={styles.titleRow}>
              <Ionicons name="trash-outline" size={18} color="#FB7185" />
              <Text style={[styles.rowTitle, styles.dangerText]}>Reset Statistics</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </Pressable>
        </View>

        {/* Dev-only quick jump helper (automatically stripped from production builds) */}
        {/* {__DEV__ && (
          <>
            <Text style={styles.sectionHeader}>DEV TOOLS (DEBUG ONLY)</Text>
            <View style={styles.card}>
              <Text style={styles.devSub}>
                Jump previews a level on Home without unlocking skipped stages or awarding trophies.
              </Text>
              <View style={styles.jumpGrid}>
                {[1, 4, 10, 100, 500, 900, 998, 999].map((lvl) => (
                  <Pressable
                    key={lvl}
                    style={[
                      styles.jumpChip,
                      currentLevel === lvl && styles.jumpChipActive,
                    ]}
                    onPress={() => onJumpLevel?.(lvl)}
                  >
                    <Text
                      style={[
                        styles.jumpChipText,
                        currentLevel === lvl && styles.jumpChipTextActive,
                      ]}
                    >
                      {lvl}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </>
        )} */}

        {/* Support & Legal Links */}
        <Text style={styles.sectionHeader}>SUPPORT & LEGAL</Text>
        <View style={styles.card}>
          <Pressable
            onPress={() => void handleRateUs()}
            style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          >
            <View style={styles.titleRow}>
              <Ionicons name="star" size={19} color="#FACC15" />
              <Text style={styles.rowTitle}>Rate Us</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => void handleShare()}
            style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          >
            <View style={styles.titleRow}>
              <Ionicons name="share-social-outline" size={19} color="#22D3EE" />
              <Text style={styles.rowTitle}>Share App</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#64748B" />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => void handleOpenLink(PRIVACY_POLICY_URL)}
            style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          >
            <View style={styles.titleRow}>
              <Ionicons name="shield-checkmark-outline" size={19} color="#34D399" />
              <Text style={styles.rowTitle}>Privacy Policy</Text>
            </View>
            <Ionicons name="open-outline" size={17} color="#64748B" />
          </Pressable>

          <View style={styles.divider} />

          <Pressable
            onPress={() => void handleOpenLink(TERMS_URL)}
            style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
          >
            <View style={styles.titleRow}>
              <Ionicons name="document-text-outline" size={19} color="#CBD5E1" />
              <Text style={styles.rowTitle}>Terms & Conditions</Text>
            </View>
            <Ionicons name="open-outline" size={17} color="#64748B" />
          </Pressable>
        </View>

        {/* About Developer Card */}
        <Text style={styles.sectionHeader}>ABOUT DEVELOPER - KABINDO4</Text>
        <View style={styles.aboutCard}>
          <Text style={styles.aboutText}>Anotech Digital Solutions</Text>

          <TouchableOpacity onPress={() => void handleOpenLink(DEVELOPER_URL)}>
            <Text style={styles.aboutSubText}>anotechdigital.com</Text>
          </TouchableOpacity>

          <View style={styles.versionRow}>
            <Text style={styles.versionText}>Version {appVersion}</Text>
            <Text style={styles.buildText}>Ecosystem Build</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    flex: 1,
    backgroundColor: '#061423',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#16314E',
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 7,
    paddingHorizontal: 11,
    backgroundColor: '#0E243C',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#1E3F63',
  },
  backText: {
    color: '#F8FAFC',
    fontWeight: '700',
    fontSize: 13,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: '900',
  },
  headerSpacer: {
    width: 68,
  },
  pressed: {
    opacity: 0.65,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  sectionHeader: {
    color: '#7EA5CC',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    marginBottom: 8,
    marginTop: 6,
  },
  card: {
    backgroundColor: '#0B1F35',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: '#1B3A5A',
    marginBottom: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  rowTextWrap: {
    flex: 1,
    paddingRight: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
  },
  rowTitle: {
    color: '#F8FAFC',
    fontSize: 14,
    fontWeight: '700',
  },
  rowSub: {
    color: '#86A9CB',
    fontSize: 12,
    marginTop: 3,
    paddingLeft: 28,
  },
  goldText: {
    color: '#FBBF24',
  },
  dangerText: {
    color: '#FB7185',
  },
  divider: {
    height: 1,
    backgroundColor: '#16314E',
  },
  statsHeader: {
    paddingTop: 10,
    paddingBottom: 8,
  },
  statGrid: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 12,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#061423',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#16314E',
  },
  statVal: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  statLbl: {
    color: '#7EA5CC',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  devSub: {
    color: '#86A9CB',
    fontSize: 11,
    paddingTop: 10,
    marginBottom: 8,
  },
  jumpGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingBottom: 12,
  },
  jumpChip: {
    width: '22.4%',
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#061423',
    borderWidth: 1,
    borderColor: '#1E4063',
    alignItems: 'center',
  },
  jumpChipActive: {
    backgroundColor: '#0891B2',
    borderColor: '#67E8F9',
  },
  jumpChipText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '800',
  },
  jumpChipTextActive: {
    color: '#FFFFFF',
  },
  aboutCard: {
    backgroundColor: '#0B1F35',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#F59E0B',
    marginBottom: 20,
  },
  aboutText: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
  aboutSubText: {
    color: '#22D3EE',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
    textDecorationLine: 'underline',
  },
  versionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#16314E',
  },
  versionText: {
    color: '#34D399',
    fontWeight: '800',
    fontSize: 12,
  },
  buildText: {
    color: '#FBBF24',
    fontWeight: '700',
    fontSize: 12,
  },
});