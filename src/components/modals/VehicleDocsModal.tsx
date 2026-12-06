// src/components/modals/VehicleDocsModal.tsx
import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { X, RotateCcw } from 'lucide-react-native';
import { VehicleDocs } from '../../types/motovault';
import MobileSingleDatePicker from '../MobileSingleDatePicker';

interface VehicleDocsModalProps {
  visible: boolean;
  onClose: () => void;
  docs: VehicleDocs;
  onSave: (updated: Partial<VehicleDocs>) => Promise<void> | void;
}

export default function VehicleDocsModal({
  visible,
  onClose,
  docs,
  onSave,
}: VehicleDocsModalProps) {
  const [form, setForm] = useState<VehicleDocs>(docs);

  useEffect(() => {
    if (visible) {
      setForm(docs);
    }
  }, [visible, docs]);

  if (!visible) return null;

  const renderPickerField = (
    label: string,
    field: keyof Pick<
      VehicleDocs,
      'apache_puc' | 'apache_insurance' | 'jupiter_puc' | 'jupiter_insurance'
    >
  ) => (
    <View style={styles.fieldGroup}>
      <View style={styles.labelRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {form[field] ? (
          <TouchableOpacity
            onPress={() => setForm((prev) => ({ ...prev, [field]: '' }))}
          >
            <RotateCcw color="#94a3b8" size={13} />
          </TouchableOpacity>
        ) : null}
      </View>
      <MobileSingleDatePicker
        value={form[field]}
        onChange={(iso) => setForm((prev) => ({ ...prev, [field]: iso }))}
        placeholder="Pick expiry date"
      />
    </View>
  );

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>PUC & Insurance Expiry Dates</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X color="#94a3b8" size={18} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            <Text style={styles.groupSky}>Apache RTR 160 4V</Text>
            {renderPickerField('PUC Expiry Date', 'apache_puc')}
            {renderPickerField('Insurance Expiry Date', 'apache_insurance')}

            <Text style={styles.groupPurple}>Abhijit's Jupiter</Text>
            {renderPickerField('PUC Expiry Date', 'jupiter_puc')}
            {renderPickerField('Insurance Expiry Date', 'jupiter_insurance')}
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={async () => {
                await onSave(form);
                onClose();
              }}
            >
              <Text style={styles.saveText}>Save Dates</Text>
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
    backgroundColor: 'rgba(2, 6, 23, 0.82)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0f172a',
    borderTopColor: '#1e293b',
    borderTopWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '88%',
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  closeBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: '#020617',
  },
  body: {
    gap: 10,
    paddingBottom: 12,
  },
  groupSky: {
    color: '#7dd3fc',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  groupPurple: {
    color: '#d8b4fe',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 8,
  },
  fieldGroup: {
    gap: 5,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldLabel: {
    color: '#cbd5e1',
    fontSize: 12,
    fontWeight: '600',
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 10,
    borderTopColor: '#1e293b',
    borderTopWidth: 1,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 13,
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
  saveBtn: {
    flex: 1.4,
    paddingVertical: 12,
    borderRadius: 13,
    backgroundColor: '#f59e0b',
    alignItems: 'center',
  },
  saveText: {
    color: '#020617',
    fontSize: 13,
    fontWeight: '900',
  },
});