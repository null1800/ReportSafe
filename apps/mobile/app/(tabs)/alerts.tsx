import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, RefreshControl } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { colors, spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import type { Alert } from '@reportsafe/api-client';
import { Card, LoadingState, EmptyState, ErrorState } from '../../src/components';
import { citizenClient } from '../../src/lib/api';
import { formatAreaCode, formatAlertTime } from '../../src/lib/format';

const ALL_AREAS = 'All Areas';
const AREAS = [ALL_AREAS, 'Kabulonga', 'Chilenje', 'Matero', 'Chelstone', 'Woodlands', 'Roma'];

export default function AlertsScreen() {
  const [selectedArea, setSelectedArea] = useState(ALL_AREAS);

  const { data: alerts, isLoading, isError, refetch, isRefetching } = useQuery<Alert[]>({
    queryKey: ['alerts', selectedArea],
    queryFn: async () => {
      const areaParam =
        selectedArea === ALL_AREAS ? undefined : selectedArea.toUpperCase().replaceAll(' ', '_');
      return await citizenClient.getAlerts(areaParam);
    },
  });

  const isFiltered = selectedArea !== ALL_AREAS;

  return (
    <View style={styles.container}>
      <View style={styles.hero}>
        <View style={styles.heroTopRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go to home"
            onPress={() => router.push('/')}
            style={({ pressed }) => [styles.homeLink, pressed && styles.pressed]}
          >
            <Ionicons name="arrow-back" size={18} color="#D6E3FF" />
            <Text style={styles.homeLinkText}>Home</Text>
          </Pressable>
          <View style={styles.officialBadge}>
            <Ionicons name="checkmark-done-outline" size={15} color="#D6E3FF" />
            <Text style={styles.officialBadgeText}>OFFICIAL NOTICES</Text>
          </View>
        </View>
        <View style={styles.heroCopy}>
          <Text accessibilityRole="header" style={styles.heading}>Public area notices</Text>
          <Text style={styles.description}>
            Verified safety advisories and community updates from Lusaka policing stations.
          </Text>
        </View>
      </View>

      {/* Area filter */}
      <View style={styles.filterBar}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={AREAS}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.filterList}
          renderItem={({ item }) => {
            const isSelected = item === selectedArea;
            return (
              <Pressable
                style={({ pressed }) => [
                  styles.pill,
                  isSelected && styles.pillSelected,
                  pressed && styles.pressed,
                ]}
                onPress={() => setSelectedArea(item)}
                hitSlop={{ top: 4, bottom: 4 }}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Filter by ${item}`}
                accessibilityHint="Filters current public notices by area"
              >
                <Text style={[styles.pillText, isSelected && styles.pillTextSelected]}>{item}</Text>
              </Pressable>
            );
          }}
        />
      </View>

      {/* Alerts */}
      <View style={styles.listWrapper}>
        {isLoading ? (
          <View style={styles.centered}>
            <LoadingState message="Fetching area alerts…" />
          </View>
        ) : isError ? (
          <View style={styles.centered}>
            <ErrorState
              title="Failed to load notices"
              message="Could not retrieve public updates. Check your network connection."
              onRetry={() => refetch()}
            />
          </View>
        ) : alerts && alerts.length === 0 ? (
          <View style={styles.centered}>
            <EmptyState
              title="No active alerts"
              description={
                isFiltered
                  ? `There are currently no public notices for ${selectedArea}.`
                  : 'There are currently no public notices.'
              }
              {...(isFiltered
                ? { actionTitle: 'Show all areas', onAction: () => setSelectedArea(ALL_AREAS) }
                : {})}
            />
          </View>
        ) : (
          <FlatList
            data={alerts}
            keyExtractor={(item) => item.id}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={isRefetching}
                onRefresh={() => {
                  void refetch();
                }}
                colors={[colors.brandPrimary]}
                tintColor={colors.brandPrimary}
              />
            }
            renderItem={({ item }) => (
              <Card variant="default" style={styles.alertCard}>
                <View style={styles.cardMeta}>
                  <View style={styles.areaTag}>
                    <Ionicons name="location-outline" size={14} color={colors.textSecondary} />
                    <Text style={styles.areaTagText}>{formatAreaCode(item.targetArea)}</Text>
                  </View>
                  <Text style={styles.timestamp}>{formatAlertTime(item.createdAt)}</Text>
                </View>

                <Text style={styles.alertTitle}>{item.title}</Text>
                <Text style={styles.alertBody}>{item.message}</Text>
                <View style={styles.alertFooter}>
                  <Text style={styles.noticeLabel}>Public notice</Text>
                  <View style={styles.publishedLabel}>
                    <Ionicons name="checkmark-circle-outline" size={14} color={colors.success} />
                    <Text style={styles.publishedText}>Published</Text>
                  </View>
                </View>
              </Card>
            )}
          />
        )}
      </View>

      <View style={styles.emergencyCard}>
        <View style={styles.emergencyIcon}>
          <Ionicons name="call-outline" size={18} color={colors.danger} />
        </View>
        <Text style={styles.emergencyText}>
          Immediate emergency? Call Zambia Police on{' '}
          <Text style={styles.emergencyNumber}>991</Text> or{' '}
          <Text style={styles.emergencyNumber}>999</Text>.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgDefault,
  },
  hero: {
    backgroundColor: '#0B1F3A',
    paddingHorizontal: spacing[6],
    paddingTop: spacing[4],
    paddingBottom: spacing[5],
    borderBottomLeftRadius: radii.xl,
    borderBottomRightRadius: radii.xl,
    gap: spacing[3],
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  homeLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    minHeight: 32,
  },
  homeLinkText: {
    color: '#D6E3FF',
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  officialBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    borderWidth: 1,
    borderColor: '#4A6485',
    borderRadius: radii.full,
    backgroundColor: '#18345A',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
  },
  officialBadgeText: {
    color: '#D6E3FF',
    fontSize: 9,
    fontWeight: fontWeight.bold,
    letterSpacing: 0.4,
  },
  heroCopy: {
    gap: spacing[1],
  },
  heading: {
    color: colors.textInverse,
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
    lineHeight: 32,
  },
  description: {
    color: '#D6E3FF',
    fontSize: fontSize.sm,
    lineHeight: 21,
  },
  filterBar: {
    backgroundColor: colors.surfaceDefault,
  },
  filterList: {
    paddingHorizontal: spacing[6],
    paddingTop: spacing[3],
    paddingBottom: spacing[2],
    gap: spacing[1],
  },
  pill: {
    minHeight: 40,
    paddingHorizontal: spacing[3],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.surfaceDefault,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  pillSelected: {
    backgroundColor: colors.brandPrimary,
    borderColor: colors.brandPrimary,
  },
  pillText: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  pillTextSelected: {
    color: colors.textInverse,
    fontWeight: fontWeight.semibold,
  },
  listWrapper: {
    flex: 1,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing[6],
  },
  listContent: {
    paddingHorizontal: spacing[6],
    paddingTop: spacing[2],
    gap: spacing[3],
    paddingBottom: spacing[4],
  },
  alertCard: {
    gap: spacing[3],
    backgroundColor: colors.surfaceDefault,
  },
  cardMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  areaTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    borderRadius: radii.full,
    backgroundColor: colors.brandPrimarySubtle,
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
  },
  areaTagText: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  timestamp: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  alertTitle: {
    fontSize: fontSize.base,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  alertBody: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    lineHeight: fontSize.sm * 1.5,
  },
  alertFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing[2],
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    paddingTop: spacing[2],
  },
  noticeLabel: {
    color: colors.textSecondary,
    fontSize: fontSize.xs,
  },
  publishedLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
  },
  publishedText: {
    color: colors.success,
    fontSize: 10,
    fontWeight: fontWeight.semibold,
  },
  emergencyCard: {
    marginHorizontal: spacing[6],
    marginTop: spacing[2],
    marginBottom: spacing[4],
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.xl,
    padding: spacing[3],
  },
  emergencyIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.dangerSubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emergencyText: {
    flex: 1,
    color: colors.textSecondary,
    fontSize: fontSize.xs,
    lineHeight: 18,
  },
  emergencyNumber: {
    color: colors.textPrimary,
    fontWeight: fontWeight.bold,
  },
  pressed: {
    opacity: 0.75,
  },
});
