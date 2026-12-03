import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { spacing, fontSize, fontWeight, radii } from '@reportsafe/ui-tokens';
import type { ColorTokens } from '@reportsafe/ui-tokens';
import { categoryLabels } from '@reportsafe/ui-tokens';
import type { CitizenReportResponse } from '@reportsafe/api-client';
import { StatusChip, Card, Button, Banner, LoadingState, ErrorState } from '../../src/components';
import { citizenClient } from '../../src/lib/api';
import { useThemeColors } from '../../src/lib/useThemeColors';

export default function StatusDetailScreen() {
  const colors = useThemeColors();
  const styles = createStyles(colors);
  const { reference, secret } = useLocalSearchParams<{ reference: string; secret: string }>();
  const [replyText, setReplyText] = useState('');
  const queryClient = useQueryClient();

  const reportRef = reference ?? '';
  const reportSec = secret ?? '';

  const { data, isLoading, isError, refetch } = useQuery<CitizenReportResponse>({
    queryKey: ['report-status', reportRef],
    queryFn: async () => {
      if (!reportRef || !reportSec) {
        throw new Error('Missing reference or recovery secret');
      }
      return await citizenClient.getReportStatus(reportRef, reportSec);
    },
    enabled: !!reportRef && !!reportSec,
  });
  const report = data?.report;
  const messages = data?.messages ?? [];

  const sendMutation = useMutation({
    mutationFn: async (text: string) => {
      return await citizenClient.sendMessage(reportRef, reportSec, text);
    },
    onSuccess: () => {
      setReplyText('');
      queryClient.invalidateQueries({ queryKey: ['report-status', reportRef] });
    },
  });

  const handleSendMessage = () => {
    if (!replyText.trim() || sendMutation.isPending) return;
    sendMutation.mutate(replyText.trim());
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <LoadingState message="Fetching report status timeline…" />
      </View>
    );
  }

  if (isError || !report) {
    return (
      <View style={styles.centerContainer}>
        <ErrorState
          title="Could not load report"
          message="Please ensure your reference and recovery secret are correct."
          onRetry={() => refetch()}
        />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.keyboardContainer}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.heroTopRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => router.back()}
              style={({ pressed }) => [styles.backLink, pressed && styles.pressed]}
            >
              <Ionicons name="arrow-back" size={18} color={colors.textInverse} />
              <Text style={styles.backText}>Back</Text>
            </Pressable>
            <View style={styles.zeroTraceBadge}>
              <Ionicons name="shield-checkmark-outline" size={14} color={colors.brandPrimary} />
              <Text style={styles.zeroTraceText}>ZERO-TRACE</Text>
            </View>
          </View>
          <View style={styles.heroCopy}>
            <Text accessibilityRole="header" style={styles.heading}>Report status</Text>
            <Text style={styles.description}>Case reference {report.publicReference}</Text>
          </View>
        </View>

        {/* Header / Case Reference */}
        <Card variant="raised" style={styles.caseHeaderCard}>
          <View style={styles.caseHeaderRow}>
            <View>
              <Text style={styles.refLabel}>Case Reference</Text>
              <Text style={styles.refValue}>{report.publicReference}</Text>
            </View>
            <StatusChip status={report.status} />
          </View>

          <View style={styles.metaGrid}>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Category</Text>
              <Text style={styles.metaValue}>
                {categoryLabels[report.category] ?? report.category}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Area</Text>
              <Text style={styles.metaValue}>{report.areaCode ?? 'Unspecified'}</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Station</Text>
              <Text style={styles.metaValue}>—</Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={styles.metaLabel}>Last updated</Text>
              <Text style={styles.metaValue}>
                {new Date(report.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
          </View>

          {data.statusHistory.at(-1)?.reason && <Banner variant="info" title="Official update from handling officer" message={data.statusHistory.at(-1)!.reason!} />}
        </Card>

        {/* Messaging Thread */}
        <View style={styles.threadSection}>
          <Text style={styles.threadHeading}>Anonymous conversation with officer</Text>
          <Text style={styles.threadSub}>
            Messages sent here are encrypted and do not reveal your phone number, name, or identity.
          </Text>

          {messages.length === 0 ? (
            <Card variant="default">
              <Text style={styles.emptyMessagesText}>
                No messages yet. When an officer reviews your report, their questions or updates will appear here.
              </Text>
            </Card>
          ) : (
            messages.map((msg) => {
              const isOfficer = msg.senderType === 'officer';
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.messageBubble,
                    isOfficer ? styles.officerBubble : styles.citizenBubble,
                  ]}
                >
                  <Text style={[styles.messageSender, isOfficer && styles.officerSender]}>
                    {isOfficer ? '🛡️ Police Officer' : 'Citizen (You)'}
                  </Text>
                  <Text style={styles.messageBody}>{msg.body}</Text>
                  <Text style={styles.messageTime}>
                    {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </View>
              );
            })
          )}
        </View>

        {/* Reply Input Box */}
        <Card variant="default" style={styles.replyBox}>
          <Text style={styles.replyLabel}>Send an anonymous reply</Text>
          <TextInput
            style={styles.replyInput}
            multiline
            placeholder="Type your message to the officer…"
            placeholderTextColor={colors.textDisabled}
            value={replyText}
            onChangeText={setReplyText}
          />
          <Button
            title={sendMutation.isPending ? 'Sending…' : 'Send message'}
            disabled={!replyText.trim() || sendMutation.isPending}
            loading={sendMutation.isPending}
            onPress={handleSendMessage}
            size="sm"
          />
        </Card>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function createStyles(colors: ColorTokens) {
  return StyleSheet.create({
  keyboardContainer: {
    flex: 1,
    backgroundColor: colors.bgDefault,
  },
  hero: {
    marginHorizontal: -spacing[6],
    marginTop: -spacing[6],
    backgroundColor: colors.brandPrimaryHover,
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
  backLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    minHeight: 32,
  },
  backText: {
    color: colors.textInverse,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
  },
  zeroTraceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.surfaceDefault,
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
  },
  zeroTraceText: {
    color: colors.brandPrimary,
    fontSize: 10,
    fontWeight: fontWeight.bold,
  },
  heroCopy: {
    gap: spacing[1],
  },
  heading: {
    color: colors.textInverse,
    fontSize: fontSize['2xl'],
    fontWeight: fontWeight.bold,
  },
  description: {
    color: colors.textInverse,
    fontSize: fontSize.sm,
  },
  pressed: {
    opacity: 0.75,
  },
  content: {
    padding: spacing[6],
    gap: spacing[6],
    paddingBottom: spacing[12],
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing[6],
    backgroundColor: colors.bgDefault,
  },
  caseHeaderCard: {
    gap: spacing[4],
  },
  caseHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  refLabel: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    color: colors.textSecondary,
    textTransform: 'uppercase',
  },
  refValue: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    fontFamily: 'monospace',
    color: colors.textPrimary,
  },
  metaGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[3],
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    paddingTop: spacing[3],
  },
  metaItem: {
    width: '45%',
    gap: 2,
  },
  metaLabel: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
  },
  metaValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.medium,
    color: colors.textPrimary,
  },
  threadSection: {
    gap: spacing[3],
  },
  threadHeading: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.bold,
    color: colors.textPrimary,
  },
  threadSub: {
    fontSize: fontSize.xs,
    color: colors.textSecondary,
    lineHeight: fontSize.xs * 1.5,
  },
  emptyMessagesText: {
    fontSize: fontSize.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    padding: spacing[3],
  },
  messageBubble: {
    borderRadius: radii.xl,
    padding: spacing[4],
    gap: spacing[1],
    maxWidth: '88%',
  },
  officerBubble: {
    alignSelf: 'flex-start',
    backgroundColor: colors.brandPrimarySubtle,
    borderBottomLeftRadius: 4,
  },
  citizenBubble: {
    alignSelf: 'flex-end',
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderBottomRightRadius: 4,
  },
  messageSender: {
    fontSize: fontSize.xs,
    fontWeight: fontWeight.bold,
    color: colors.textSecondary,
  },
  officerSender: {
    color: colors.brandPrimary,
  },
  messageBody: {
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    lineHeight: fontSize.sm * 1.5,
  },
  messageTime: {
    fontSize: 10,
    color: colors.textDisabled,
    alignSelf: 'flex-end',
  },
  replyBox: {
    gap: spacing[3],
  },
  replyLabel: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.textPrimary,
  },
  replyInput: {
    minHeight: 80,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    padding: spacing[3],
    fontSize: fontSize.sm,
    color: colors.textPrimary,
    backgroundColor: colors.surfaceDefault,
    textAlignVertical: 'top',
  },
  });
}
