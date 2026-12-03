import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import MetricCard from './MetricCard';
import StatusChip from './StatusChip';
import WeeklyActivityChart from './WeeklyActivityChart';
import StationReadinessChecklist from './StationReadinessChecklist';
import ReportSafeLogo from './ReportSafeLogo';
import type { OfficerReport } from '@reportsafe/api-client';

describe('Dashboard Component System', () => {
  describe('ReportSafeLogo', () => {
    it('uses transparent logo variants selected by the application theme', () => {
      const html = renderToString(<ReportSafeLogo alt="ReportSafe" />);

      expect(html).toContain('src="/reportsafe-logo-light.svg"');
      expect(html).toContain('src="/reportsafe-logo.svg"');
      expect(html).toContain('dark:hidden');
      expect(html).toContain('hidden dark:block');
    });
  });

  describe('MetricCard', () => {
    it('renders label, value, and description correctly', () => {
      const html = renderToString(
        <MetricCard
          label="Needs Triage"
          value={5}
          description="Requires officer first review"
          tone="amber"
          icon="!"
        />
      );

      expect(html).toContain('Needs Triage');
      expect(html).toContain('5');
      expect(html).toContain('Requires officer first review');
      expect(html).toContain('metric-icon-amber');
    });

    it('applies urgent attention border and ring when urgent is true', () => {
      const html = renderToString(
        <MetricCard
          label="Needs Triage"
          value={3}
          description="Action required"
          tone="amber"
          urgent={true}
        />
      );

      expect(html).toContain('border-amber-400');
      expect(html).toContain('ring-amber-300');
    });

    it('renders navigation link when to prop is supplied', () => {
      const html = renderToString(
        <StaticRouter location="/">
          <MetricCard
            label="Active Incidents"
            value={12}
            description="Open cases"
            to="/inbox"
          />
        </StaticRouter>
      );

      expect(html).toContain('href="/inbox"');
      expect(html).toContain('Active Incidents');
    });
  });

  describe('StatusChip', () => {
    it('renders all statuses with semantic styling and accessible labels', () => {
      const newHtml = renderToString(<StatusChip status="new" />);
      expect(newHtml).toContain('New');
      expect(newHtml).toContain('var(--brand)');

      const inProgressHtml = renderToString(<StatusChip status="in_progress" />);
      expect(inProgressHtml).toContain('In review');
      expect(inProgressHtml).toContain('var(--warning');

      const resolvedHtml = renderToString(<StatusChip status="resolved" />);
      expect(resolvedHtml).toContain('Resolved');
      expect(resolvedHtml).toContain('var(--success');

      const rejectedHtml = renderToString(<StatusChip status="rejected" />);
      expect(rejectedHtml).toContain('Rejected');
      expect(rejectedHtml).toContain('var(--danger');
    });
  });

  describe('WeeklyActivityChart', () => {
    it('renders 7-day timeline volume header and total count', () => {
      const mockReports: OfficerReport[] = [
        {
          id: '123e4567-e89b-12d3-a456-426614174000',
          publicReference: 'RS-TEST-1',
          category: 'theft',
          description: 'Test incident description',
          status: 'new',
          areaCode: 'Lusaka Central',
          stationId: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const html = renderToString(
        <StaticRouter location="/">
          <WeeklyActivityChart reports={mockReports} />
        </StaticRouter>
      );

      const text = html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ');
      expect(text).toContain('7-Day Incident Volume');
      expect(text).toContain('1 cases');
      expect(text).toContain('avg reports / day');
      expect(html).toContain('href="/inbox"');
    });
  });

  describe('StationReadinessChecklist', () => {
    it('displays station assignment and TOTP verification status', () => {
      const html = renderToString(
        <StaticRouter location="/">
          <StationReadinessChecklist
            officer={{
              name: 'Inspector Mwale',
              email: 'mwale@police.gov.zm',
              role: 'supervisor',
              station: 'Woodlands Station',
              hasTotp: true,
            }}
            pendingTriageCount={0}
            openCasesCount={4}
          />
        </StaticRouter>
      );

      const text = html.replace(/<!--.*?-->/g, '').replace(/<[^>]+>/g, ' ');
      expect(html).toContain('Station Readiness &amp; Protocols');
      expect(text).toContain('4 of 4 done');
      expect(text).toContain('Assigned to Woodlands Station');
      expect(text).toContain('Hardware / TOTP Authenticator active');
    });
  });
});
