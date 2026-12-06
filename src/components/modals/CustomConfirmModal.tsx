// src/components/modals/CustomConfirmModal.tsx
import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { AlertTriangle, LogOut, Trash2 } from 'lucide-react-native';

export type ConfirmVariant = 'soft-delete' | 'full-delete' | 'logout' | 'warning';

interface CustomConfirmModalProps {
  visible: boolean;
  variant: ConfirmVariant;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function CustomConfirmModal({
  visible,
  variant,
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: CustomConfirmModalProps) {
  if (!visible) return null;

  const isDanger = variant === 'full-delete' || variant === 'logout';
  const accentColor = isDanger ? '#f43f5e' : '#f59e0b';
  const badgeBg = isDanger
    ? 'rgba(244, 63, 94, 0.14)'
    : 'rgba(245, 158, 11, 0.14)';

  const renderIcon = () => {
    switch (variant) {
      case 'logout':
        return <LogOut color={accentColor} size={24} />;
      case 'full-delete':
        return <AlertTriangle color={accentColor} size={24} />;
      default:
        return <Trash2 color={accentColor} size={24} />;
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={[styles.card, { borderColor: isDanger ? 'rgba(244, 63, 94, 0.35)' : 'rgba(245, 158, 11, 0.35)' }]}>
          <View style={[styles.iconWrap, { backgroundColor: badgeBg }]}>
            {renderIcon()}
          </View>

          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>

          <View style={styles.btnRow}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onCancel}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelText}>{cancelLabel}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.confirmBtn, { backgroundColor: accentColor }]}
              onPress={onConfirm}
              activeOpacity={0.85}
            >
              <Text
                style={[
                  styles.confirmText,
                  { color: isDanger ? '#ffffff' : '#020617' },
                ]}
              >
                {confirmLabel}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderRadius: 24,
    padding: 22,
    alignItems: 'center',
  },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '800',
    textAlign: 'center',
  },
  message: {
    color: '#94a3b8',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 19,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 20,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: '#020617',
    borderColor: '#334155',
    borderWidth: 1,
    alignItems: 'center',
  },
  cancelText: {
    color: '#cbd5e1',
    fontSize: 13,
    fontWeight: '700',
  },
  confirmBtn: {
    flex: 1.2,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  confirmText: {
    fontSize: 13,
    fontWeight: '900',
  },
});