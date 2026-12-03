import React, { useState } from 'react';
import { View, Text, StyleSheet, Image, Pressable, ActivityIndicator, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import { Card, Banner } from './index';

export interface ProcessedPhoto {
  uri: string;
  width: number;
  height: number;
}

export interface PhotoAttachmentProps {
  photos?: ProcessedPhoto[];
  onPhotosSelected: (photos: ProcessedPhoto[]) => void;
  readOnly?: boolean;
}

export const PhotoAttachment: React.FC<PhotoAttachmentProps> = ({
  photos = [],
  onPhotosSelected,
  readOnly = false,
}) => {
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTakePhoto = async () => {
    setError(null);
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        setError('Camera permission was declined. You can still choose a photo from your library.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ quality: 0.85, exif: false });
      if (!result.canceled && result.assets[0]) await processAsset(result.assets[0]);
    } catch {
      setError('Could not open the camera. Please choose a photo from your library.');
    }
  };

  const processAsset = async (asset: ImagePicker.ImagePickerAsset) => {
    if (asset.fileSize && asset.fileSize > 10 * 1024 * 1024) {
      setError('Choose an image smaller than 10 MB.');
      return;
    }
    setProcessing(true);
    try {
      let manipulated = await ImageManipulator.manipulateAsync(asset.uri, [{ resize: { width: 1600 } }], {
        compress: 0.88, format: ImageManipulator.SaveFormat.JPEG,
      });
      if (asset.fileSize && asset.fileSize > 7 * 1024 * 1024) {
        manipulated = await ImageManipulator.manipulateAsync(manipulated.uri, [{ resize: { width: 1200 } }], {
          compress: 0.72, format: ImageManipulator.SaveFormat.JPEG,
        });
      }
      const response = await fetch(manipulated.uri);
      const blob = await response.blob();
      if (blob.size > 9 * 1024 * 1024) {
        setError('This image is still too large after compression. Choose a smaller image.');
        return;
      }
      onPhotosSelected([...photos, { uri: manipulated.uri, width: manipulated.width, height: manipulated.height }]);
    } catch {
      setError('Could not process photo. Please try another image.');
    } finally { setProcessing(false); }
  };

  const handlePickImage = async () => {
    setError(null);
    try {
      // 1. Pick image
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.8,
        exif: false, // Ensure camera/gallery drops EXIF
      });

      if (result.canceled || !result.assets[0]) {
        return;
      }

      const originalAsset = result.assets[0];
      await processAsset(originalAsset);
    } catch (err: unknown) {
      setError('Could not process photo. Ensure permissions are granted.');
    } finally { /* processing lifecycle is managed by processAsset */ }
  };

  const handleRemovePhoto = () => {
    onPhotosSelected(photos.slice(0, -1));
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>Evidence Photo (Optional)</Text>

      {photos.length ? (
        <View style={styles.photosList}>
        {photos.map((photo, index) => <Card key={`${photo.uri}-${index}`} variant="default" style={styles.previewCard}>
          <Image source={{ uri: photo.uri }} style={styles.imagePreview} accessibilityLabel={`Attached photo ${index + 1}`} />
          <View style={styles.actionRow}>
            <Text style={styles.removeText}>{`Photo ${index + 1}`}</Text>
            {readOnly ? null : (
              <Pressable onPress={() => onPhotosSelected(photos.filter((_, photoIndex) => photoIndex !== index))} hitSlop={8}>
                <Text style={styles.removeText}>Remove photo</Text>
              </Pressable>
            )}
          </View>
        </Card>)}
        {!readOnly && photos.length < 3 ? <Pressable onPress={() => Alert.alert('Attach a photo', 'Choose a photo source', [
          { text: 'Take photo', onPress: () => { void handleTakePhoto(); } },
          { text: 'Choose from library', onPress: () => { void handlePickImage(); } },
          { text: 'Cancel', style: 'cancel' },
        ])} style={styles.addMore}><Text style={styles.uploadPrompt}>+ Add another photo</Text></Pressable> : null}
        </View>
      ) : (
        <Card variant="outlined" style={styles.uploadCard} onPress={() => Alert.alert('Attach a photo', 'Choose a photo source', [
          { text: 'Take photo', onPress: () => { void handleTakePhoto(); } },
          { text: 'Choose from library', onPress: () => { void handlePickImage(); } },
          { text: 'Cancel', style: 'cancel' },
        ])}>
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
  photosList: { gap: spacing[2] },
  addMore: { alignItems: 'center', padding: spacing[3] },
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
