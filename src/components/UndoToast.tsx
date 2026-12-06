// src/components/UndoToast.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { RotateCcw } from 'lucide-react-native';

interface UndoToastProps {
  label: string | null;
  onUndo: () => void;
  bottomOffset?: number;
}

export default function UndoToast({
  label,
  onUndo,
  bottomOffset = 92,
}: UndoToastProps) {
  if (!label) return null;

  return (
    <View style={[styles.container, { bottom: bottomOffset }]}>
      <Text style={styles.text} numberOfLines={1}>
        {label}
      </Text>
      <TouchableOpacity style={styles.btn} onPress={onUndo} activeOpacity={0.85}>
        <RotateCcw color="#020617" size={14} />
        <Text style={styles.btnText}>Undo</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 14,
    right: 14,
    backgroundColor: '#0f172a',
    borderColor: '#334155',
    borderWidth: 1,
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 80,
    elevation: 8,
  },
  text: {
    color: '#f1f5f9',
    fontSize: 12,
    flex: 1,
  },
  btn: {
    backgroundColor: '#f59e0b',
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  btnText: {
    color: '#020617',
    fontSize: 12,
    fontWeight: '800',
  },
});