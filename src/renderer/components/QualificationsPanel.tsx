import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography
} from '@mui/material';
import {
  Add as AddIcon,
  Check as CheckIcon,
  Close as CloseIcon,
  Delete as DeleteIcon,
  Edit as EditIcon
} from '@mui/icons-material';
import type {
  Qualification,
  QualificationInput,
  QualificationKind,
  QualificationStatus
} from '../../shared/types';

const KIND_LABELS: Record<QualificationKind, string> = {
  certificate: 'Zertifikat',
  degree: 'Abschluss'
};

const STATUS_LABELS: Record<QualificationStatus, string> = {
  present: 'vorhanden',
  in_progress: 'in Vorbereitung'
};

const EMPTY_INPUT: QualificationInput = { kind: 'certificate', name: '', status: 'present' };

/** IPC-Fehler ohne Electron-Präfix ("Error invoking remote method '…': Error: …") */
function errorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
}

interface FieldsProps {
  value: QualificationInput;
  onChange: (value: QualificationInput) => void;
  onSubmit: () => void;
  autoFocus?: boolean;
}

/** Name, Art, Stand – für die Neu-Zeile und die Bearbeiten-Zeile */
function QualificationFields({ value, onChange, onSubmit, autoFocus }: FieldsProps) {
  return (
    <>
      <TextField
        size="small"
        label="Name"
        placeholder="z. B. ISTQB CTFL, M.Sc. Informatik"
        value={value.name}
        autoFocus={autoFocus}
        onChange={e => onChange({ ...value, name: e.target.value })}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onSubmit(); } }}
        sx={{ flex: 1, minWidth: 220 }}
        inputProps={{ maxLength: 200 }}
      />
      <FormControl size="small" sx={{ minWidth: 140 }}>
        <InputLabel>Art</InputLabel>
        <Select
          label="Art"
          value={value.kind}
          onChange={e => onChange({ ...value, kind: e.target.value as QualificationKind })}
        >
          <MenuItem value="certificate">{KIND_LABELS.certificate}</MenuItem>
          <MenuItem value="degree">{KIND_LABELS.degree}</MenuItem>
        </Select>
      </FormControl>
      <FormControl size="small" sx={{ minWidth: 160 }}>
        <InputLabel>Stand</InputLabel>
        <Select
          label="Stand"
          value={value.status}
          onChange={e => onChange({ ...value, status: e.target.value as QualificationStatus })}
        >
          <MenuItem value="present">{STATUS_LABELS.present}</MenuItem>
          <MenuItem value="in_progress">{STATUS_LABELS.in_progress}</MenuItem>
        </Select>
      </FormControl>
    </>
  );
}

/**
 * Profil-Tab "Zertifikate & Abschlüsse": einzige Quelle für Nachweise im Matching.
 */
export const QualificationsPanel: React.FC = () => {
  const [items, setItems] = useState<Qualification[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<QualificationInput>(EMPTY_INPUT);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editDraft, setEditDraft] = useState<QualificationInput>(EMPTY_INPUT);
  const [deleteTarget, setDeleteTarget] = useState<Qualification | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      setItems(await window.api.getQualifications());
      setLoaded(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);

  useEffect(() => { reload(); }, [reload]);

  const run = async (action: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    try {
      await action();
      await reload();
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleAdd = async () => {
    if (!draft.name.trim() || busy) return;
    if (await run(() => window.api.createQualification(draft))) {
      setDraft({ ...EMPTY_INPUT, kind: draft.kind });
    }
  };

  const startEdit = (item: Qualification) => {
    setEditingId(item.id);
    setEditDraft({ kind: item.kind, name: item.name, status: item.status });
    setError(null);
  };

  const handleSaveEdit = async () => {
    if (editingId === null || !editDraft.name.trim() || busy) return;
    if (await run(() => window.api.updateQualification(editingId, editDraft))) {
      setEditingId(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    setDeleteTarget(null);
    await run(() => window.api.deleteQualification(id));
  };

  return (
    <Paper sx={{ p: 3 }}>
      <Typography variant="h6" gutterBottom>
        Zertifikate & Abschlüsse
      </Typography>
      <Typography variant="body2" color="text.secondary" paragraph>
        Nur was hier steht, gilt beim Matching als Nachweis. Aus Skills wird nichts abgeleitet.
        „In Vorbereitung“ zählt als nicht vorhanden.
      </Typography>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
        <QualificationFields value={draft} onChange={setDraft} onSubmit={handleAdd} />
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleAdd}
          disabled={!draft.name.trim() || busy}
        >
          Hinzufügen
        </Button>
      </Box>

      {loaded && items.length === 0 ? (
        <Typography color="text.secondary">
          Noch keine Einträge. Das Matching geht dann von „Zertifikate: keine“ und „Abschlüsse: keine“ aus.
        </Typography>
      ) : (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell>Art</TableCell>
              <TableCell>Stand</TableCell>
              <TableCell align="right">Aktionen</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map(item => (
              editingId === item.id ? (
                <TableRow key={item.id}>
                  <TableCell colSpan={3}>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                      <QualificationFields value={editDraft} onChange={setEditDraft} onSubmit={handleSaveEdit} autoFocus />
                    </Box>
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Speichern">
                      <span>
                        <IconButton onClick={handleSaveEdit} disabled={!editDraft.name.trim() || busy} aria-label="Speichern">
                          <CheckIcon />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Abbrechen">
                      <IconButton onClick={() => setEditingId(null)} aria-label="Abbrechen">
                        <CloseIcon />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ) : (
                <TableRow key={item.id}>
                  <TableCell>{item.name}</TableCell>
                  <TableCell>{KIND_LABELS[item.kind]}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={STATUS_LABELS[item.status]}
                      color={item.status === 'present' ? 'success' : 'default'}
                      variant={item.status === 'present' ? 'filled' : 'outlined'}
                    />
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    <Tooltip title="Bearbeiten">
                      <IconButton onClick={() => startEdit(item)} disabled={busy} aria-label={`${item.name} bearbeiten`}>
                        <EditIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Entfernen">
                      <IconButton onClick={() => setDeleteTarget(item)} disabled={busy} aria-label={`${item.name} entfernen`}>
                        <DeleteIcon />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              )
            ))}
          </TableBody>
        </Table>
      )}

      <Dialog open={deleteTarget !== null} onClose={() => setDeleteTarget(null)}>
        <DialogTitle>Eintrag entfernen?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            „{deleteTarget?.name}“ ({deleteTarget ? KIND_LABELS[deleteTarget.kind] : ''}) wird aus dem Profil entfernt.
            Künftige Matchings werten diesen Nachweis dann als nicht vorhanden.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Abbrechen</Button>
          <Button color="error" variant="contained" onClick={handleDeleteConfirm}>
            Entfernen
          </Button>
        </DialogActions>
      </Dialog>
    </Paper>
  );
};
