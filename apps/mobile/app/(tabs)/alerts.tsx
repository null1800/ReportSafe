import React, { useState } from 'react';
import { View, Text, StyleSheet, FlatList, Pressable, RefreshControl } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { colors, spacing, fontSize, fontWeight, radii, lusakaAreas } from '@reportsafe/ui-tokens';
import type { Alert } from '@reportsafe/api-client';
import { Card, Banner, LoadingState, EmptyState, ErrorState } from '../../src/components';
import { citizenClient } from '../../src/lib/api';

const AREAS = ['All Areas', ...lusakaAreas];

export default function AlertsScreen() {
  const [selectedArea, setSelectedArea] = useState('All Areas');

  const { data: alerts, isLoading, isError, refetch, isRefetching } = useQuery<Alert[]>({
    queryKey: ['alerts', selectedArea],
    queryFn: async () => {
      const areaParam = selectedArea === 'All Areas' ? undefined : selectedArea.toUpperCase().replaceAll(' ', '_');
      return await citizenClient.getAlerts(areaParam);
    },
  });

  return (
    <View style={styles.container}>
      {/* Area Picker Pills */}
      <View style={styles.pillContainer}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={AREAS}
          keyExtractor={(item) => item}
          contentContainerStyle={styles.pillList}
          renderItem={({ item }) => {
            const isSelected = item === selectedArea;
            return (
              <Pressable
                style={[styles.pill, isSelected && styles.pillSelected]}
                onPress={() => setSelectedArea(item)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`Filter by ${item}`}
              >
                <Text style={[styles.pillText, isSelected && styles.pillTextSelected]}>
                  {item}
                </Text>
              </Pressable>
            );
          }}
        />
      </View>

      {/* Main Alerts List */}
      <View style={styles.listWrapper}>
        {isLoading ? (
          <View style={styles.centerContainer}>
            <LoadingState message="Fetching area alerts…" />
          </View>
        ) : isError ? (
          <View style={styles.centerContainer}>
            <ErrorState
              title="Failed to load notices"
              message="Could not retrieve public updates. Check your network connection."
              onRetry={() => refetch()}
            />
          </View>
        ) : alerts && alerts.length === 0 ? (
          <View style={styles.centerContainer}>
            <EmptyState
              icon="🔔"
              title="No active alerts"
              description={`There are currently no public notices issued for ${selectedArea}.`}
              actionTitle="Check all areas"
              onAction={() => setSelectedArea('All Areas')}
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
                onRefresh={() => refetch()}
                colors={[colors.brandPrimary]}
                tintColor={colors.brandPrimary}
              />
            }
            renderItem={({ item }) => {
              return (
                <Card variant="raised" style={styles.alertCard}>
                  <View style={styles.cardHeader}>
                    <View style={styles.headerLeft}>
                      <Text style={styles.areaTag}>📍 {item.targetArea}</Text>
                    </View>
                    <Text style={styles.timestamp}>
                      {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </Text>
                  </View>

                  <Text style={styles.alertTitle}>{item.title}</Text>
                  <Text style={styles.alertBody}>{item.message}</Text>
                </Card>
              );
            }}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bgDefault,
  },
  pillContainer: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
  },
  pillList: {
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    gap: spacing[2],
  },
  pill: {
    minHeight: 36,
    paddingHorizontal: spacing[4],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.full,
    backgroundColor: colors.bgSubtle,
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
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing[6],
  },
  listContent: {
    padding: spacing[6],
    gap: spacing[4],
    paddingBottom: spacing[12],
  },
  alertCard: {
    gap: spacing[3],
    backgroundColor: colors.surfaceDefault,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
  },
  areaTag: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.medium,
    color: colors.textSecondary,
  },
  timestamp: {
    fontSize: 10,
    color: colors.textDisabled,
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
});
