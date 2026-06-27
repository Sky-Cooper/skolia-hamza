import { Avatar } from '../../components/icons';
import { DataTable, Pill, Progress, type Column } from '../../components/ui';

interface Lead {
  id: number;
  name: string;
  parent: string;
  niveau: string;
  score: number;
  stage: string;
}

const LEADS: Lead[] = [
  { id: 1, name: 'Yasmine Berrada', parent: 'Mme Berrada', niveau: 'CE2', score: 92, stage: 'Entretien' },
  { id: 2, name: 'Adam El Fassi', parent: 'M. El Fassi', niveau: '6ème', score: 88, stage: 'Dossier reçu' },
  { id: 3, name: 'Lina Tahiri', parent: 'Mme Tahiri', niveau: 'PS', score: 81, stage: 'Pré-inscription' },
  { id: 4, name: 'Karim Benjelloun', parent: 'M. Benjelloun', niveau: '3ème', score: 76, stage: 'Entretien' },
  { id: 5, name: 'Sara Cherkaoui', parent: 'Mme Cherkaoui', niveau: 'CP', score: 74, stage: 'Test' },
];

const columns: Column<Lead>[] = [
  {
    key: 'name',
    header: 'Élève',
    width: '2fr',
    render: (r) => (
      <div className="flex items-center gap-3">
        <Avatar name={r.name} size={28} />
        <span className="t-text text-[13px] font-medium">{r.name}</span>
      </div>
    ),
  },
  {
    key: 'parent',
    header: 'Parent',
    width: '1.4fr',
    render: (r) => <span className="t-text-2 text-[12px]">{r.parent}</span>,
  },
  {
    key: 'niveau',
    header: 'Niveau',
    width: '0.8fr',
    render: (r) => <span className="t-text text-[12px] font-medium">{r.niveau}</span>,
  },
  {
    key: 'score',
    header: 'Score',
    width: '1fr',
    render: (r) => (
      <div className="flex items-center gap-2">
        <span className="num t-text text-[13px] font-medium">{r.score}</span>
        <div className="w-12">
          <Progress value={r.score} tone={r.score > 80 ? 'gold' : 'navy'} />
        </div>
      </div>
    ),
  },
  {
    key: 'stage',
    header: 'Étape',
    width: '1.2fr',
    render: (r) => <Pill tone={r.score > 85 ? 'gold' : 'slate'}>{r.stage}</Pill>,
  },
];

/** Demo of the reusable DataTable — the prototype's Admissions leads grid. */
export function LeadsTable() {
  return (
    <DataTable
      title="Leads récents"
      subtitle={`${LEADS.length} candidats`}
      data={LEADS}
      rowKey={(r) => r.id}
      columns={columns}
      onRowClick={(r) => console.log('open lead', r.id)}
    />
  );
}
