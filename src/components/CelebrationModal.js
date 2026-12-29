import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, Animated, Easing } from 'react-native';

export default function CelebrationModal({ visible, levelNum, onNext }) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 6,
          tension: 40,
          useNativeDriver: true,
        }),
        Animated.loop(
          Animated.timing(rotateAnim, {
            toValue: 1,
            duration: 5000,
            easing: Easing.linear,
            useNativeDriver: true,
          })
        ),
      ]).start();
    } else {
      scaleAnim.setValue(0);
      rotateAnim.setValue(0);
    }
  }, [visible]);

  const spin = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <Animated.View style={[styles.card, { transform: [{ scale: scaleAnim }] }]}>
          {/* Rotating halo background */}
          <Animated.View style={[styles.halo, { transform: [{ rotate: spin }] }]} />

          <Text style={styles.emojiRow}>👑🏆🎉🎺</Text>
          <Text style={styles.title}>LEVEL COMPLETE!</Text>
          <Text style={styles.subtitle}>You completed Level {levelNum} / 999</Text>

          {/* Progress gauge */}
          <View style={styles.progressContainer}>
            <View style={styles.progressHeader}>
              <Text style={styles.progressText}>999 Levels Progression</Text>
              <Text style={styles.progressPercent}>{Math.round((levelNum / 999) * 100)}%</Text>
            </View>
            <View style={styles.barBackground}>
              <View style={[styles.barFill, { width: `${(levelNum / 999) * 100}%` }]} />
            </View>
          </View>

          <View style={styles.starsContainer}>
            <Text style={styles.star}>⭐</Text>
            <Text style={[styles.star, styles.bigStar]}>⭐</Text>
            <Text style={styles.star}>⭐</Text>
          </View>

          <TouchableOpacity style={styles.nextButton} onPress={onNext} activeOpacity={0.85}>
            <Text style={styles.nextText}>CONTINUE TO LEVEL {levelNum + 1} ➔</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 8, 16, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '85%',
    backgroundColor: '#172136',
    borderRadius: 32,
    padding: 26,
    borderWidth: 3,
    borderColor: '#FFD60A',
    alignItems: 'center',
    shadowColor: '#FFD60A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4,
    shadowRadius: 18,
    elevation: 12,
    position: 'relative',
    overflow: 'hidden',
  },
  halo: {
    position: 'absolute',
    top: -40,
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 2,
    borderColor: 'rgba(255, 214, 10, 0.15)',
    borderStyle: 'dashed',
    opacity: 0.5,
  },
  emojiRow: {
    fontSize: 42,
    marginBottom: 12,
  },
  title: {
    color: '#FFD60A',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
  subtitle: {
    color: '#00D2FF',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 6,
    marginBottom: 20,
  },
  progressContainer: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    padding: 12,
    borderRadius: 16,
    marginBottom: 20,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressText: {
    color: '#8A9DB0',
    fontSize: 11,
    fontWeight: '700',
  },
  progressPercent: {
    color: '#FFD60A',
    fontSize: 11,
    fontWeight: '800',
  },
  barBackground: {
    height: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 5,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    backgroundColor: '#00D2FF',
    borderRadius: 5,
  },
  starsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
  },
  star: {
    fontSize: 34,
    marginHorizontal: 4,
  },
  bigStar: {
    fontSize: 48,
    marginTop: -8,
  },
  nextButton: {
    backgroundColor: '#27C653',
    width: '100%',
    paddingVertical: 16,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 4,
  },
  nextText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
});