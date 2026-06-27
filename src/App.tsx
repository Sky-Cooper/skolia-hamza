import { useEffect, useState } from 'react';
import { Layout } from './components/layout/Layout';
import { RoleGate } from './components/auth/RoleGate';
import { RoleBadge } from './components/auth/RoleBadge';
import { AdmissionsPage } from './features/admissions/AdmissionsPage';
import { ProfileDetail } from './components/auth/ProfileDetail';
import { FinancePage, type FinanceView } from './features/finance/FinancePage';
import { ExpensesAccountingPage } from './features/finance/ExpensesAccountingPage';
import { TuitionPlansPage } from './features/finance/TuitionPlansPage';
import { PayrollPage } from './features/finance/PayrollPage';
import { FinanceAnalyticsPage } from './features/finance/FinanceAnalyticsPage';
import { TaxConfigPage } from './features/finance/TaxConfigPage';
import { AccountingReportsPage } from './features/finance/AccountingReportsPage';
import { ContractsPage } from './features/finance/ContractsPage';
import { UsersPage } from './features/users/UsersPage';
import { AcademicPage } from './features/academic/AcademicPage';
import { MatieresAffectationPage } from './features/academic/MatieresAffectationPage';
import { MealsPage } from './features/canteen/MealsPage';
import { MealOrdersPage } from './features/canteen/MealOrdersPage';
import { CatalogPage } from './features/canteen/CatalogPage';
import { TransportPage } from './features/transport/TransportPage';
import { StopsPage } from './features/transport/StopsPage';
import { AssignmentsPage } from './features/transport/AssignmentsPage';
import { SuiviPage } from './features/transport/SuiviPage';
import { ExitQueuePage } from './features/transport/ExitQueuePage';
import { CartePage } from './features/transport/CartePage';
import { AttendancePage } from './features/activity/AttendancePage';
import { GoldenPointsPage } from './features/activity/GoldenPointsPage';
import { IncidentsPage } from './features/activity/IncidentsPage';
import { TicketsPage } from './features/communication/TicketsPage';
import { ChannelsPage } from './features/communication/ChannelsPage';
import { LogsPage } from './features/communication/LogsPage';
import { HealthPage } from './features/health/HealthPage';
import { DataExportPage } from './features/dataexport/DataExportPage';
import { ClubsPage } from './features/pedagogy/ClubsPage';
import { EventsPage } from './features/pedagogy/EventsPage';
import { DevoirsPage } from './features/pedagogy/DevoirsPage';
import { EvaluationsPage } from './features/pedagogy/EvaluationsPage';
import { InscriptionsPage } from './features/pedagogy/InscriptionsPage';
import { SoutienPage } from './features/pedagogy/SoutienPage';
import { EmploiPage } from './features/pedagogy/EmploiPage';
import { AbsencesPage } from './features/staff/AbsencesPage';
import { PointagePage } from './features/staff/PointagePage';
import { TodosPage } from './features/staff/TodosPage';
import { DirectorDashboardPage } from './features/pilotage/DashboardPage';
import { ConseillerPage } from './features/pilotage/ConseillerPage';
import { ProfitabilityPage } from './features/pilotage/ProfitabilityPage';
import { PrevisionsPage } from './features/pilotage/PrevisionsPage';
import { SettingsPage } from './features/establishment/SettingsPage';
import { LostFoundPage } from './features/establishment/LostFoundPage';
import { ConduitePage } from './features/establishment/ConduitePage';
import { AuthScreen } from './features/auth/AuthScreen';
import { LogoMark } from './components/icons';
import { useAuth, useNav } from './store/uiStore';
import { ROUTE_META, getSectionsForRole } from './config/navigation';
import { ROLE_META } from './config/roles';

function Card({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="rounded-xl p-5" style={{ background: 'var(--panel)' }}>
      <div className="t-text text-[14px] font-medium">{title}</div>
      <div className="t-text-3 mt-1 text-[12px]">{desc}</div>
    </div>
  );
}

function PageContent() {
  const { route } = useNav();
  const { user, role } = useAuth();
  const meta = ROUTE_META[route];

  if (!role || !user) return null;

  // Header profile menu pages.
  if (route === 'profile') return <ProfileDetail view="user" />;
  if (route === 'school') return <ProfileDetail view="school" />;

  // Real director dashboard (replaces the placeholder for directors).
  if (route === 'dashboard' && role === 'DIRECTOR') return <DirectorDashboardPage />;

  // Finance — new accounting subsections.
  if (route === 'finance-accounting') return <ExpensesAccountingPage />;
  if (route === 'finance-tuition') return <TuitionPlansPage />;
  if (route === 'finance-payroll') return <PayrollPage />;
  if (route === 'finance-analytics') return <FinanceAnalyticsPage />;
  if (route === 'finance-tax-config') return <TaxConfigPage />;
  if (route === 'finance-reports') return <AccountingReportsPage />;
  if (route === 'finance-contracts') return <ContractsPage />;

  // Finance subsections (Dashboard → Finance group).
  if (route.startsWith('finance-')) return <FinancePage view={route as FinanceView} />;

  // Gestion → Utilisateurs (create accounts).
  if (route === 'utilisateurs') return <UsersPage />;

  // Académique → Années scolaires (nested: year → terms + classes → subjects).
  if (route === 'academique') return <AcademicPage />;

  // Académique → Matières & affectation (matière → classes → enseignant).
  if (route === 'matieres') return <MatieresAffectationPage />;

  // Cantine → Repas / Commandes / Catalogue.
  if (route === 'cantine-repas') return <MealsPage />;
  if (route === 'cantine-commandes') return <MealOrdersPage />;
  if (route === 'cantine-catalogue') return <CatalogPage />;

  // Transport → Parc de bus (nested) / Affectations / Arrêts.
  if (route === 'transport-bus') return <TransportPage />;
  if (route === 'transport-affectations') return <AssignmentsPage />;
  if (route === 'transport-arrets') return <StopsPage />;
  if (route === 'transport-suivi') return <SuiviPage />;
  if (route === 'transport-sortie') return <ExitQueuePage />;
  if (route === 'transport-carte') return <CartePage />;

  // Activité → Présence / Points d'or / Incidents.
  if (route === 'activite-presence') return <AttendancePage />;
  if (route === 'activite-points') return <GoldenPointsPage />;
  if (route === 'activite-incidents') return <IncidentsPage />;

  // Communication → Tickets / Canaux / Journal d'envois.
  if (route === 'comm-tickets') return <TicketsPage />;
  if (route === 'comm-channels') return <ChannelsPage />;
  if (route === 'comm-journal') return <LogsPage />;

  // Santé → Dossiers santé (médical + vaccinations).
  if (route === 'sante-dossiers') return <HealthPage />;

  // Gestion → Export des données (school-wide ZIP export).
  if (route === 'export-data') return <DataExportPage />;

  // Croissance → Admissions (CRM des prospects).
  if (route === 'admissions') return <AdmissionsPage />;

  // Pédagogie → Clubs / Événements / Devoirs / Évaluations / Inscriptions / Soutien / Emploi du temps.
  if (route === 'ped-clubs') return <ClubsPage />;
  if (route === 'ped-events') return <EventsPage />;
  if (route === 'ped-homework') return <DevoirsPage />;
  if (route === 'ped-assessments') return <EvaluationsPage />;
  if (route === 'ped-enrollments') return <InscriptionsPage />;
  if (route === 'ped-remediation') return <SoutienPage />;
  if (route === 'ped-timetable') return <EmploiPage />;

  // Personnel → Absences / Pointage / Tâches.
  if (route === 'staff-absences') return <AbsencesPage />;
  if (route === 'staff-pointage') return <PointagePage />;
  if (route === 'staff-todos') return <TodosPage />;

  // Pilotage → Conseiller / Rentabilité / Prévisions.
  if (route === 'pil-conseiller') return <ConseillerPage />;
  if (route === 'pil-rentabilite') return <ProfitabilityPage />;
  if (route === 'pil-previsions') return <PrevisionsPage />;

  // Établissement → Paramètres / Objets trouvés / Synthèse de conduite.
  if (route === 'etab-parametres') return <SettingsPage />;
  if (route === 'etab-objets') return <LostFoundPage />;
  if (route === 'etab-conduite') return <ConduitePage />;

  // Count the features this role can reach — purely to show the gating works.
  const featureCount = getSectionsForRole(role).reduce((n, s) => n + s.items.length, 0);

  return (
    <div data-route={route} className="px-6 pb-16 lg:px-10">
      <section className="flex flex-wrap items-center gap-3 pt-6 pb-8">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="t-text text-[26px] font-semibold">{meta.title}</h1>
            <RoleBadge role={role} />
          </div>
          <p className="t-text-2 mt-1.5 text-[13px]">
            Bonjour <span className="font-medium">{user.full_name}</span> — vous voyez{' '}
            <span className="font-medium" style={{ color: 'var(--role)' }}>
              {featureCount} modules
            </span>{' '}
            adaptés au rôle {ROLE_META[role].label}.
          </p>
        </div>
      </section>


      <div
        className="t-surface mt-5 rounded-2xl border t-border p-8"
        style={{ boxShadow: '0 1px 2px rgba(0,0,0,0.03)' }}
      >
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {/* Visible to everyone */}
          <Card title="Vue d'ensemble" desc="KPI et activité du jour" />
          <Card title="Messages" desc="Boîte de réception unifiée" />

          {/* Gated examples — these only render for the matching roles */}
          <RoleGate roles={['DIRECTOR', 'ADMINISTRATOR']}>
            <Card title="Comptabilité" desc="Recettes, impayés, prévisions" />
            <Card title="Admissions" desc="Leads, scoring, pipeline" />
          </RoleGate>

          <RoleGate roles={['TEACHER']}>
            <Card title="Devoirs & Évaluations" desc="Notez et publiez en un clic" />
            <Card title="Absences" desc="Appel et justificatifs" />
          </RoleGate>

          <RoleGate roles={['DRIVER']}>
            <Card title="Mes Trajets" desc="Itinéraires du jour" />
            <Card title="Embarquements" desc="Pointage des élèves" />
          </RoleGate>

          <RoleGate roles={['DIRECTOR']}>
            <Card title="Le Conseiller" desc="Conseils IA pour la direction" />
          </RoleGate>
        </div>
      </div>
    </div>
  );
}

function Splash() {
  return (
    <div
      className="flex min-h-screen items-center justify-center"
      style={{ background: 'var(--bg)' }}
    >
      <div className="animate-pulse">
        <LogoMark size={40} />
      </div>
    </div>
  );
}

export default function App() {
  const { isAuthenticated, loadSession } = useAuth();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadSession().finally(() => setReady(true));
  }, [loadSession]);

  if (!ready) return <Splash />;
  if (!isAuthenticated) return <AuthScreen />;

  return (
    <Layout>
      <PageContent />
    </Layout>
  );
}
