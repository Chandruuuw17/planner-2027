import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useLock } from '../components/Lock';
import { Button, Card, DeleteButton, FormScreen, Input, Notice, Progress } from '../components/ui';
import { Backup, BackupError, inspectBackup, Problem, restoreFiles, writeBackup } from '../lib/backup';
import { exportFile, files, pickBackup } from '../lib/backupIo';
import { formatDate, relativeDate } from '../lib/dates';
import { formatSize, storageUsed } from '../lib/files';
import { canLock, lockSupported, unlock } from '../lib/lock';
import { ownerName } from '../lib/model';
import type { Reader } from '../lib/zip';
import { useStore } from '../store';
import { color, space, type } from '../theme';

const PROBLEMS: Record<Problem, string> = {
  'not-backup': 'That is not a Planner 2027 backup. Choose a file whose name starts with Planner-2027-backup.',
  newer: 'This backup was made by a newer version of the app. Update the app, then try again.',
  damaged: 'This backup is damaged, so nothing was restored. Your planner is as it was.',
  'too-big': 'Your files are too big for one backup. The limit is about 4 GB. Remove some large files and empty the bin.',
  'no-space': 'There is not enough free space on this phone.',
};
const explain = (e: unknown, other: string) => (e instanceof BackupError ? PROBLEMS[e.problem] : other);
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function Settings() {
  const { data, today, replaceData, noteBackup } = useStore();
  const [busy, setBusy] = useState<{ label: string; ratio: number }>();
  const [message, setMessage] = useState<{ text: string; good?: boolean }>();
  const [found, setFound] = useState<{ backup: Backup; from: Reader }>();
  const held = useRef<Reader>(undefined);
  useEffect(() => () => held.current?.close(), []);

  const forget = () => {
    held.current?.close();
    held.current = undefined;
    setFound(undefined);
  };
  const run = async (label: string, work: (progress: (ratio: number) => void) => Promise<void>, failed: string) => {
    setMessage(undefined);
    setBusy({ label, ratio: 0 });
    try {
      await work((ratio) => setBusy({ label, ratio }));
    } catch (e) {
      console.warn(label, e);
      setMessage({ text: explain(e, failed) });
    } finally {
      setBusy(undefined);
    }
  };

  const make = () =>
    run(
      'Making the backup',
      async (progress) => {
        await exportFile(`Planner-2027-backup-${today}.zip`, (out) => writeBackup(data, today, out, files, progress));
        noteBackup();
      },
      'The backup could not be made. Check that the phone has free space, then try again.',
    );

  const choose = () =>
    run(
      'Checking the backup',
      async () => {
        forget();
        const from = await pickBackup();
        if (!from) return;
        held.current = from;
        try {
          setFound({ from, backup: await inspectBackup(from) });
        } catch (e) {
          forget();
          throw e;
        }
      },
      'That file could not be opened. Please try again.',
    );

  const restore = () =>
    found &&
    run(
      'Restoring',
      async (progress) => {
        await restoreFiles(found.from, found.backup, data, files, progress);
        await replaceData(found.backup.data);
        forget();
        setMessage({ good: true, text: 'Your planner has been restored.' });
      },
      'The backup could not be restored. Your planner is as it was.',
    );

  const b = found?.backup;
  return (
    <FormScreen>
      <NameCard />
      {lockSupported && <LockCard />}
      <Card>
        <View style={{ gap: space.md }}>
          <Text style={type.heading}>Backup</Text>
          <Text style={type.body}>Puts your whole planner and all your files ({formatSize(storageUsed(data))}) into one file. Save it somewhere other than this phone, such as Google Drive, iCloud or your computer.</Text>
          <Text style={type.small}>{data.lastBackup ? `Last backup file made: ${relativeDate(data.lastBackup, today)}.` : 'No backup made yet.'} The file is not protected by a password, so keep it private.</Text>
          {!busy && <Button icon="cloud-upload-outline" label="Make a backup" onPress={make} />}
        </View>
      </Card>
      <Card>
        <View style={{ gap: space.md }}>
          <Text style={type.heading}>Restore</Text>
          {!b ? (
            <>
              <Text style={type.body}>Brings back everything from a backup file, for example on a new phone.</Text>
              {!busy && <Button kind="quiet" icon="cloud-download-outline" label="Choose a backup" onPress={choose} />}
            </>
          ) : (
            <>
              <Text style={type.strong}>Backup{b.madeOn && ` from ${formatDate(b.madeOn, true)}`}</Text>
              <Text style={type.body}>
                {[count(b.data.tasks.length, 'task'), count(b.data.entries.length, 'calendar entry', 'calendar entries'), count(b.data.projects.length, 'project'), count(b.data.subjects.length, 'subject'), count(b.data.files.length - b.missing, 'file')].join(', ')}
              </Text>
              {b.missing > 0 && <Text style={type.small}>{count(b.missing, 'file')} listed in this backup {b.missing === 1 ? 'was' : 'were'} already missing when it was made.</Text>}
              <Notice text="Restoring replaces everything now in the app, including files. Make a backup first if you want to keep it." />
              {!busy && (
                <View style={{ flexDirection: 'row', gap: space.sm }}>
                  <Button kind="quiet" label="Cancel" onPress={forget} />
                  <DeleteButton icon="refresh" label="Replace and restore" onDelete={restore} />
                </View>
              )}
            </>
          )}
        </View>
      </Card>
      {busy && (
        <Card>
          <View style={{ gap: space.sm }}>
            <Text style={type.strong}>{busy.label}… keep the app open</Text>
            <Progress ratio={busy.ratio} label={`${Math.round(busy.ratio * 100)}%`} />
          </View>
        </Card>
      )}
      {message && (message.good ? <Text accessibilityRole="alert" style={[type.strong, { color: color.brand }]}>{message.text}</Text> : <Notice tone="danger" text={message.text} />)}
    </FormScreen>
  );
}

function NameCard() {
  const { data, setName } = useStore();
  const current = ownerName(data);
  const [text, setText] = useState(current);
  const changed = text.trim() !== current;
  return (
    <Card>
      <View style={{ gap: space.md }}>
        <Text style={type.heading}>Your name</Text>
        <Input value={text} onChangeText={setText} placeholder="Name for the greeting" accessibilityLabel="Your name" autoCapitalize="words" autoCorrect={false} maxLength={40} />
        {changed && <Button label="Save name" onPress={() => setName(text.trim())} />}
      </View>
    </Card>
  );
}

function LockCard() {
  const { on, setOn } = useLock();
  const [problem, setProblem] = useState<string>();
  const change = async () => {
    setProblem(undefined);
    try {
      if (!on && !(await canLock())) return setProblem('This phone has no screen lock. Set a PIN, fingerprint or face in your phone settings first.');
      // Asked both ways: to prove it works before locking, and to stop others turning it off.
      if (await unlock(on ? 'Turn off the app lock' : 'Turn on the app lock')) await setOn(!on);
      else setProblem('The lock was not changed.');
    } catch {
      setProblem('The lock could not be changed. Please try again.');
    }
  };
  return (
    <Card>
      <View style={{ gap: space.md }}>
        <Text style={type.heading}>App lock is {on ? 'on' : 'off'}</Text>
        <Text style={type.body}>Opens the app with your fingerprint, face or phone PIN. It locks when you open the app and after one minute away from it.</Text>
        {problem && <Notice text={problem} />}
        <Button kind={on ? 'quiet' : 'primary'} icon={on ? 'lock-open-outline' : 'lock-closed-outline'} label={on ? 'Turn off app lock' : 'Turn on app lock'} onPress={change} />
      </View>
    </Card>
  );
}
