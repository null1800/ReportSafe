import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, Pressable, ActivityIndicator } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import { Card, Button, Banner } from './index';

export interface ProcessedPhoto {
  uri: string;
  width: number;
  height: number;
}

export interface PhotoAttachmentProps {
  photo?: ProcessedPhoto | null;
  onPhotoSelected: (photo: ProcessedPhoto | null) => void;
}

export const PhotoAttachment: React.FC<PhotoAttachmentProps> = ({
  photo,
  onPhotoSelected,
}) => {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handlePickImage = async () => {
    setError(null);
    try {
      // 1. Pick image
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 0.8,
        exif: false, // Ensure camera/gallery drops EXIF
      });

      if (result.canceled || !result.assets[0]) {
        return;
      }

      setProcessing(true);
      const originalAsset = result.assets[0];

      // 2. Re-encode and compress (strips all residual GPS, device & EXIF metadata)
      const manipulated = await ImageManipulator.manipulateAsync(
        originalAsset.uri,
        [{ resize: { width: 1200 } }], // Compress to standard resolution for low data
        {
          compress: 0.7,
          format: ImageManipulator.SaveFormat.JPEG,
        }
      );

      onPhotoSelected({
        uri: manipulated.uri,
        width: manipulated.width,
        height: manipulated.height,
      });
    } catch (err: unknown) {
      setError('Could not process photo. Ensure permissions are granted.');
    } finally {
      setProcessing(false);
    }
  };

  const handleRemovePhoto = () => {
    onPhotoSelected(null);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Evidence Photo (Optional)</Text>

      {photo ? (
        <Card variant="default" style={styles.previewCard}>
          <Image source={{ uri: photo.uri }} style={styles.imagePreview} accessibilityLabel="Attached photo" />
          <View style={styles.actionRow}>
            <Pressable onPress={handleRemovePhoto} hitSlop={8}>
              <Text style={styles.removeText}>Remove photo</Text>
            </Pressable>
          </View>
        </Card>
      ) : (
        <Card variant="outlined" style={styles.uploadCard} onPress={handlePickImage}>
          {processing ? (
            <ActivityIndicator size="small" color={colors.brandPrimary} />
          ) : (
            <View style={styles.placeholderContent}>
              <Text style={styles.cameraIcon}>📷</Text>
              <Text style={styles.uploadPrompt}>Attach a photo</Text>
              <Text style={styles.uploadSub}>
                Re-encoded locally before sending to remove device and location tags.
              </Text>
            </View>
          )}
        </Card>
      )}

      {error && (
        <Banner
          variant="danger"
          title="Photo error"
          message={error}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing[2],
  },
  label: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  uploadCard: {
    padding: spacing[6],
    alignItems: 'center',
    justifyContent: 'center',
    borderStyle: 'dashed',
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
    borderRadius: radii.xl,
  },
  placeholderContent: {
    alignItems: 'center',
    gap: spacing[1],
  },
  cameraIcon: {
    fontSize: 28,
  },
  uploadPrompt: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.brandPrimary,
  },
  uploadSub: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    textAlign: 'center',
    maxWidth: 240,
    lineHeight: fontSize.xs * 1.5,
  },
  previewCard: {
    padding: spacing[3],
    gap: spacing[2],
  },
  imagePreview: {
    width: '100%',
    height: 180,
    borderRadius: radii.lg,
    backgroundColor: colors.bgMuted,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: spacing[1],
  },
  removeText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.danger,
  },
});
