import * as ImagePicker from 'expo-image-picker';
import { useEffect, useState } from 'react';
import { Alert, BackHandler, Image, ScrollView, StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { assignRemoteJob, completeJobChecklistItem, confirmJobPhoto, createCustomer, createJobInvoice, createRemoteJob, createVehicle, findCustomers, getJobChecklist, getJobInvoice, getJobs, getMembers, getMe, getServices, getStoredToken, logJobCommunication, login, presignJobPhoto, recordJobPayment, transitionRemoteJob, uploadPhotoWithProgress } from './api';
import type { RemoteJob } from './api';
import type { Session, ShopMember, ShopService } from './api';
import { advance, normalizePlate, owner, tasks } from './workflow';
import type { Department, Job, Role } from './workflow';
import { Badge, Button, Card, Input, Text } from './mobile/ui/primitives';

const roleFor = (role?: string): Role => role === 'TECHNICIAN' ? 'Technician' : role === 'FINANCE' ? 'Finance' : role === 'SHOP_OWNER' ? 'Owner' : 'Manager';
// Replace or extend this roster when the centre's technician team is configured.
const technicians = ['Meera', 'Arjun', 'Riya'];
const empty = { vehicle: '', plate: '', scope: '', customerName: '', customerPhone: '', make: '', model: '' };
const workOptions: Record<Department, string[]> = {
  'Detailing Centre': ['Paint correction', 'Ceramic coating', 'Paint protection film', 'Interior detailing', 'Leather conditioning', 'Odour treatment', 'Other'],
  'Car Wash': ['Exterior wash', 'Interior vacuum', 'Wheel and tyre clean', 'Wax finish', 'Full wash package', 'Other'],
};
const rupees = (amount: number) => '₹' + amount.toLocaleString('en-IN');

function ActionButton({ label, onPress, primary = false }: { label: string; onPress: () => void; primary?: boolean }) {
  return <Button variant={primary ? 'primary' : 'secondary'} onPress={onPress}>
    <Text>{label}</Text>
  </Button>;
}

function Field({ label, value, onChangeText, numeric = false }: {
  label: string; value: string; onChangeText: (text: string) => void; numeric?: boolean;
}) {
  return <View style={styles.field}><Text style={styles.body}>{label}</Text>
    <Input accessibilityLabel={label} value={value} onChangeText={onChangeText}
      keyboardType={numeric ? 'number-pad' : 'default'} />
  </View>;
}

async function loadSession(accessToken: string): Promise<Session> {
  const { id, username, displayName, memberships } = await getMe(accessToken);
  return { accessToken, user: { id, username, displayName }, membership: memberships?.[0] };
}

function Login({ onSignedIn, startupError }: { onSignedIn: (session: Session) => void; startupError: string }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(startupError);
  const submit = async () => {
    if (busy) return;
    if (!username.trim() || !password) { setError('Enter your username and password.'); return; }
    setBusy(true); setError('');
    try {
      onSignedIn(await login(username.trim(), password));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.loginContent}>
    <Text style={styles.brand}>PITLANE</Text><Text style={styles.title}>Sign in</Text><Text style={styles.muted}>Use your shop account to access today’s work.</Text>
    <Field label="Username" value={username} onChangeText={setUsername} />
    <View style={styles.field}><Text style={styles.body}>Password</Text><Input accessibilityLabel="Password" secureTextEntry value={password} onChangeText={setPassword} /></View>
    {!!error && <Text style={styles.warning}>{error}</Text>}<ActionButton primary label={busy ? 'Signing in…' : 'Sign in'} onPress={submit} />
  </ScrollView></SafeAreaView>;
}

function Workshop({ session }: { session: Session }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const role = roleFor(session.membership?.role);
  const [department, setDepartment] = useState<Department>('Detailing Centre');
  const [tab, setTab] = useState<'Jobs' | 'Register'>('Jobs');
  const [selected, setSelected] = useState<number | null>(null);
  const [intake, setIntake] = useState(false);
  const [draft, setDraft] = useState(empty);
  const [selectedWorks, setSelectedWorks] = useState<string[]>([]);
  const [estimate, setEstimate] = useState('');
  const [selectedTechnician, setSelectedTechnician] = useState('');
  const [vehiclePhoto, setVehiclePhoto] = useState<string | null>(null);
  const [photoProgress, setPhotoProgress] = useState(0);
  const [remoteChecklist, setRemoteChecklist] = useState<any[]>([]);
  const [remoteMembers, setRemoteMembers] = useState<ShopMember[]>([]);
  const [remoteServices, setRemoteServices] = useState<ShopService[]>([]);
  const [remoteConfigError, setRemoteConfigError] = useState(false);

  useEffect(() => {
    const shopId = session.membership?.shopId;
    if (!shopId) return;
    Promise.all([getMembers(shopId, session.accessToken), getServices(shopId, session.accessToken)])
      .then(([members, services]) => { setRemoteMembers(members); setRemoteServices(services); setRemoteConfigError(false); })
      .catch(() => setRemoteConfigError(true));
  }, [session.accessToken, session.membership?.shopId]);

  useEffect(() => {
    const shopId = session.membership?.shopId;
    if (!shopId) return;
    getJobs(shopId, session.accessToken).then(remoteJobs => {
      const mapped = remoteJobs.map((remote: RemoteJob, index) => ({
        id: 2000 + index, remoteId: remote.id, remoteVersion: remote.version, vehicle: `${remote.vehicle.make} ${remote.vehicle.model}`, plate: remote.vehicle.registrationNumber,
        scope: remote.services.map(service => service.serviceNameSnapshot).join(', '), department: (remote.department?.name === 'Car Wash' ? 'Car Wash' : 'Detailing Centre') as Department,
        stage: remote.status === 'IN_PROGRESS' ? 'In workshop' : remote.status === 'QUALITY_CHECK' ? 'Quality check' : remote.status === 'READY_FOR_HANDOVER' ? 'Delivery' : remote.status === 'COMPLETED' ? 'Completed' : remote.status === 'ASSIGNED' ? 'Assign' : 'Estimate' as Job['stage'],
        technician: remote.assignedTo?.user.displayName, done: 0,
      }));
      setJobs(mapped);
    }).catch(() => setRemoteConfigError(true));
  }, [session.accessToken, session.membership?.shopId]);

  const configuredTechnicians = remoteMembers.filter(member => member.role === 'TECHNICIAN').map(member => member.user.displayName);
  const configuredDepartments = Array.from(new Set(remoteServices.map(service => service.department.name)));
  const activeWorkOptions = remoteServices.filter(service => service.department.name === department).map(service => service.name);

  const visible = jobs.filter(job => job.department === department && (
    role === 'Technician' ? Boolean(job.technician)
      : role === 'Finance' ? ['Invoice', 'Payment', 'Delivery', 'Completed'].includes(job.stage) : true
  ));
  const active = visible.filter(job => job.stage !== 'Completed');
  const mine = active.filter(job => owner[job.stage] === role);
  const progress = active.filter(job => owner[job.stage] !== role);
  const job = visible.find(item => item.id === selected);
  const leaveJob = () => { setSelected(null); setIntake(false); setEstimate(''); setVehiclePhoto(null); setSelectedWorks([]); setSelectedTechnician(''); };
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (intake || selected !== null) {
        leaveJob();
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [intake, selected]);
  const openJob = (item: Job) => { setSelected(item.id); setEstimate(String(item.estimate ?? '')); setSelectedTechnician(item.technician ?? ''); };
  useEffect(() => {
    if (!job?.remoteId || role !== 'Technician') { setRemoteChecklist([]); return; }
    getJobChecklist(session.membership!.shopId, job.remoteId, session.accessToken)
      .then(items => setRemoteChecklist(items))
      .catch(() => setRemoteChecklist([]));
  }, [selected, job?.remoteId, role]);
  const completeRemoteChecklist = async (item: any) => {
    if (!job?.remoteId) return;
    try {
      const updated = await completeJobChecklistItem(session.membership!.shopId, job.remoteId, item.id, session.accessToken);
      setRemoteChecklist(current => current.map(entry => entry.id === updated.id ? updated : entry));
    } catch (error) { Alert.alert('Could not update checklist', error instanceof Error ? error.message : 'Try again.'); }
  };
  const reportBlocker = () => {
    if (!job?.remoteId) return;
    Alert.prompt('Report blocker', 'Describe what is blocking this job.', async text => {
      if (!text?.trim()) return;
      try { await logJobCommunication(session.membership!.shopId, job.remoteId!, session.accessToken, { channel: 'INTERNAL', direction: 'OUTBOUND', content: `BLOCKER: ${text.trim()}` }); Alert.alert('Blocker reported', 'The manager has been notified.'); }
      catch (error) { Alert.alert('Could not report blocker', error instanceof Error ? error.message : 'Try again.'); }
    });
  };
  const captureWorkPhoto = async () => {
    if (!job?.remoteId) return;
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) { Alert.alert('Camera permission needed', 'Allow camera access to capture work evidence.'); return; }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ImagePicker.MediaTypeOptions.Images, allowsEditing: true, quality: 0.75 });
    if (result.canceled) return;
    try {
      const signed = await presignJobPhoto(session.membership!.shopId, job.remoteId, session.accessToken, { contentType: 'image/jpeg', photoKind: 'DURING' });
      await uploadPhotoWithProgress(signed.uploadUrl, result.assets[0].uri, 'image/jpeg', () => undefined);
      await confirmJobPhoto(session.membership!.shopId, job.remoteId, session.accessToken, { key: signed.key, contentType: 'image/jpeg', photoKind: 'DURING' });
      Alert.alert('Photo added', 'Work evidence was uploaded successfully.');
    } catch (error) { Alert.alert('Photo upload failed', error instanceof Error ? error.message : 'Try again.'); }
  };
  const createJob = async () => {
    const vehicle = draft.vehicle.trim(), plate = draft.plate.trim().toUpperCase(), scope = selectedWorks.join(', ');
    if (!vehicle || !normalizePlate(plate) || !scope || !draft.customerName.trim() || !draft.customerPhone.trim() || !draft.make.trim() || !draft.model.trim()) {
      Alert.alert('Complete intake', 'Enter customer, vehicle, registration, make, model, and select at least one service.');
      return;
    }
    if (jobs.some(item => item.stage !== 'Completed' && normalizePlate(item.plate) === normalizePlate(plate))) {
      Alert.alert('Vehicle already checked in', 'Open the active job from the register.');
      return;
    }
    const shopId = session.membership?.shopId;
    const departmentId = remoteServices.find(service => service.department.name === department)?.department.id;
    const serviceIds = remoteServices.filter(service => service.department.name === department && selectedWorks.includes(service.name)).map(service => service.id);
    if (!shopId || !departmentId || !serviceIds.length) {
      Alert.alert('Shop configuration unavailable', 'No active services are configured for this department.');
      return;
    }
    let remoteJob: { id: string; status: string; version: number } | undefined;
    if (shopId && departmentId && serviceIds.length) {
      try {
        const matches = await findCustomers(shopId, session.accessToken, draft.customerPhone.trim());
        const existingCustomer = matches.find(item => item.phone.replace(/\D/g, '') === draft.customerPhone.trim().replace(/\D/g, ''));
        const customer = existingCustomer ?? await createCustomer(shopId, session.accessToken, { name: draft.customerName.trim(), phone: draft.customerPhone.trim() });
        const createdVehicle = await createVehicle(shopId, session.accessToken, { customerId: customer.id, registrationNumber: plate, make: draft.make.trim(), model: draft.model.trim() });
        remoteJob = await createRemoteJob(shopId, session.accessToken, { departmentId, customerId: customer.id, vehicleId: createdVehicle.id, serviceIds, description: scope });
        if (vehiclePhoto) {
          const remoteJobId = remoteJob.id;
          const upload = async () => { const signed = await presignJobPhoto(shopId, remoteJobId, session.accessToken, { contentType: 'image/jpeg', photoKind: 'VEHICLE' }); setPhotoProgress(0.1); await uploadPhotoWithProgress(signed.uploadUrl, vehiclePhoto, 'image/jpeg', setPhotoProgress); await confirmJobPhoto(shopId, remoteJobId, session.accessToken, { key: signed.key, contentType: 'image/jpeg', photoKind: 'VEHICLE' }); setPhotoProgress(1); };
          try { await upload(); } catch { try { await upload(); } catch { Alert.alert('Photo upload failed', 'The job was checked in, but the vehicle photo could not be uploaded. You can retry from the job.'); } }
        }
      } catch (error) {
        Alert.alert('Could not check in vehicle', error instanceof Error ? error.message : 'The server rejected this check-in.');
        return;
      }
    }
    const id = Math.max(2000, ...jobs.map(item => item.id)) + 1;
    setJobs(current => [{ id, remoteId: remoteJob?.id, remoteVersion: remoteJob?.version, vehicle, plate, scope, department, stage: 'Estimate', done: 0, photos: vehiclePhoto ? [vehiclePhoto] : [] }, ...current]);
    setIntake(false); setDraft(empty); setSelectedWorks([]); setVehiclePhoto(null); setPhotoProgress(0); setSelected(id);
  };
  const takeVehiclePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Camera permission needed', 'Allow camera access to attach vehicle photos to this check-in.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      quality: 0.75,
    });
    if (!result.canceled) setVehiclePhoto(result.assets[0].uri);
  };
  const update = async (input?: { estimate?: number; technician?: string }) => {
    if (!job) return;
    const updated = advance(job, role, input);
    if (updated === job) {
      Alert.alert('Check the job details', 'Enter a positive whole-rupee estimate before continuing.');
      return;
    }
    const targetStatus = updated.stage === 'In workshop' ? 'IN_PROGRESS' : updated.stage === 'Quality check' ? 'QUALITY_CHECK' : updated.stage === 'Delivery' ? 'READY_FOR_HANDOVER' : updated.stage === 'Completed' ? 'COMPLETED' : undefined;
    if (job.remoteId && job.stage === 'Assign' && input?.technician) {
      const member = remoteMembers.find(item => item.user.displayName === input.technician);
      if (!member) { Alert.alert('Technician unavailable', 'Refresh the shop staff list and try again.'); return; }
      try {
        const remote = await assignRemoteJob(session.membership!.shopId, job.remoteId, session.accessToken, member.id);
        updated.remoteVersion = remote.version;
      } catch (error) {
        Alert.alert('Could not assign job', error instanceof Error ? error.message : 'The server rejected this assignment.');
        return;
      }
    }
    if (job.remoteId && job.stage === 'Quality check') {
      try {
        const remote = await transitionRemoteJob(session.membership!.shopId, job.remoteId, session.accessToken, 'READY_FOR_HANDOVER', job.remoteVersion ?? 1);
        updated.remoteVersion = remote.version;
      } catch (error) {
        Alert.alert('Could not approve QC', error instanceof Error ? error.message : 'The server rejected the QC approval.');
        return;
      }
    }
    if (job.remoteId && job.stage === 'Invoice') {
      try { await createJobInvoice(session.membership!.shopId, job.remoteId, session.accessToken); }
      catch (error) { Alert.alert('Could not create invoice', error instanceof Error ? error.message : 'The server rejected the invoice.'); return; }
    }
    if (job.remoteId && job.stage === 'Payment') {
      try {
        const invoice = await getJobInvoice(session.membership!.shopId, job.remoteId, session.accessToken);
        const due = Math.max(0, Number(invoice.total) - Number(invoice.paidAmount));
        if (due > 0) await recordJobPayment(session.membership!.shopId, job.remoteId, session.accessToken, { amount: due, method: 'UPI' });
      } catch (error) { Alert.alert('Could not record payment', error instanceof Error ? error.message : 'The server rejected the payment.'); return; }
    }
    if (job.remoteId && targetStatus && job.remoteVersion) {
      try {
        const remote = await transitionRemoteJob(session.membership!.shopId, job.remoteId, session.accessToken, targetStatus, job.remoteVersion);
        updated.remoteVersion = remote.version;
      } catch (error) {
        Alert.alert('Could not update job', error instanceof Error ? error.message : 'The server rejected this status change.');
        return;
      }
    }
    setJobs(current => current.map(item => item.id === job.id ? updated : item));
    if (owner[updated.stage] !== role) leaveJob();
  };
  const rows = (items: Job[]) => items.length ? items.map(item =>
    <Button variant="custom" key={item.id} accessibilityRole="button" onPress={() => openJob(item)} style={styles.row}>
      <View style={styles.rowText}><Text style={styles.name}>{item.vehicle}</Text>
        <Text style={styles.muted}>{item.plate} · PL-{item.id}</Text></View>
      <Badge>{item.stage}</Badge>
    </Button>
  ) : <Text style={styles.muted}>No jobs in this section.</Text>;
  const actionLabels: Partial<Record<Job['stage'], string>> = {
    'Quality check': 'Accept vehicle after QC', Invoice: 'Issue invoice', Payment: 'Record payment', Delivery: 'Confirm customer handover',
  };

  return <SafeAreaView style={styles.safe}>
    <StatusBar barStyle="light-content" />
    <View style={styles.header}><View><Text style={styles.brand}>PITLANE</Text><Text style={styles.muted}>Surface Works · Kochi</Text></View>
      <View style={styles.identity}><Badge>{session.user.displayName} · {role}</Badge>
        {role !== 'Technician' && role !== 'Finance' && <ActionButton label={department} onPress={() => {
          setDepartment(current => current === 'Detailing Centre' ? 'Car Wash' : 'Detailing Centre'); leaveJob();
        }} />}
      </View>
    </View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {remoteConfigError && <Text style={styles.warning}>Could not load the shop configuration. Refresh and try again.</Text>}
      {intake ? <>
          <Button variant="custom" accessibilityRole="button" accessibilityLabel="Back to jobs" onPress={leaveJob} style={styles.backButton}>
            <Text style={styles.backButtonText}>‹</Text><Text style={styles.backButtonLabel}>Jobs</Text>
          </Button>
          <Text style={styles.title}>Vehicle check-in</Text>
          <Text style={styles.muted}>Add the vehicle and what the customer wants done.</Text>
          <Button variant="custom" accessibilityRole="button" accessibilityLabel={vehiclePhoto ? 'Retake vehicle photo' : 'Take vehicle photo'} onPress={takeVehiclePhoto} style={styles.photoCard}>
            {vehiclePhoto ? <Image source={{ uri: vehiclePhoto }} style={styles.photoPreview} /> : <View style={styles.cameraCircle}><Text style={styles.cameraIcon}>📷</Text></View>}
            <View style={styles.photoCopy}><Text style={styles.photoTitle}>{vehiclePhoto ? 'Vehicle photo added' : 'Add vehicle photo'}</Text><Text style={styles.muted}>{photoProgress > 0 && photoProgress < 1 ? `Uploading ${Math.round(photoProgress * 100)}%` : vehiclePhoto ? 'Tap to retake' : 'Optional · helps identify the vehicle'}</Text></View>
            <Text style={styles.photoAction}>{vehiclePhoto ? 'Retake' : 'Camera'}</Text>
          </Button>
          <Field label="Vehicle" value={draft.vehicle} onChangeText={vehicle => setDraft({ ...draft, vehicle })} />
          <Field label="Registration number" value={draft.plate} onChangeText={plate => setDraft({ ...draft, plate })} />
          <Field label="Make" value={draft.make} onChangeText={make => setDraft({ ...draft, make })} />
          <Field label="Model" value={draft.model} onChangeText={model => setDraft({ ...draft, model })} />
          <Field label="Customer name" value={draft.customerName} onChangeText={customerName => setDraft({ ...draft, customerName })} />
          <Field label="Customer phone" value={draft.customerPhone} onChangeText={customerPhone => setDraft({ ...draft, customerPhone })} numeric />
          <View style={styles.workSection}>
            <View style={styles.workHeader}><Text style={styles.body}>Services requested</Text><Text style={styles.muted}>Select all that apply</Text></View>
            <View style={styles.workGrid}>{(activeWorkOptions.length ? activeWorkOptions : workOptions[department]).map(work => {
              const selectedWork = selectedWorks.includes(work);
              return <Button variant="custom" key={work} accessibilityRole="checkbox" accessibilityState={{ checked: selectedWork }} onPress={() => setSelectedWorks(current => selectedWork ? current.filter(item => item !== work) : [...current, work])} style={[styles.workOption, selectedWork && styles.workOptionSelected]}>
                <Text style={[styles.workCheck, selectedWork && styles.workCheckSelected]}>{selectedWork ? '✓' : '+'}</Text>
                <Text style={[styles.workText, selectedWork && styles.workTextSelected]}>{work}</Text>
              </Button>;
            })}</View>
          </View>
          <ActionButton primary label="Check in vehicle" onPress={createJob} />
        </> : job ? <>
          <ActionButton label={tab === 'Register' ? 'Back to register' : 'Back to jobs'} onPress={leaveJob} />
          <Text style={styles.title}>{job.vehicle}</Text>
          <Text style={styles.muted}>PL-{job.id} · {job.plate} · {job.stage}</Text>
          <Text style={styles.heading}>Requested work</Text><Text style={styles.body}>{job.scope}</Text>
          {role !== 'Technician' && job.estimate !== undefined && <Text style={styles.body}>Approved estimate · {rupees(job.estimate)}</Text>}
          {job.technician && <Text style={styles.muted}>Technician · {job.technician}</Text>}
          {owner[job.stage] === role && job.stage === 'Estimate' && <>
            <Field label="Approved estimate in rupees" numeric value={estimate} onChangeText={setEstimate} />
            <ActionButton primary label="Record customer approval" onPress={() => update({ estimate: Number(estimate) })} />
          </>}
          {owner[job.stage] === role && job.stage === 'Assign' && <>
            <Text style={styles.heading}>Assign technician</Text>
            <Text style={styles.muted}>Choose who will handle this vehicle.</Text>
            <View style={styles.technicianList}>{(configuredTechnicians.length ? configuredTechnicians : technicians).map(technician =>
              <Button variant="custom" key={technician} accessibilityRole="radio" accessibilityState={{ selected: selectedTechnician === technician }} onPress={() => setSelectedTechnician(technician)} style={[styles.technicianOption, selectedTechnician === technician && styles.technicianOptionSelected]}>
                <Text style={[styles.technicianText, selectedTechnician === technician && styles.technicianTextSelected]}>{technician}</Text>
              </Button>
            )}</View>
            <ActionButton primary label={selectedTechnician ? `Assign to ${selectedTechnician}` : 'Select a technician'} onPress={() => update({ technician: selectedTechnician })} />
          </>}
          {role === 'Technician' && <>
            <Text style={styles.heading}>My job checklist</Text>
            {job.remoteId && <View style={{ flexDirection: 'row', gap: 8 }}><ActionButton label="Capture work photo" onPress={captureWorkPhoto} /><ActionButton label="Report blocker" onPress={reportBlocker} /></View>}
            {remoteChecklist.length > 0 ? remoteChecklist.map(item => <View key={item.id} style={styles.row}>
              <Text style={[styles.body, styles.rowText]}>{item.label}</Text>
              {item.isDone ? <Text style={styles.muted}>Done</Text> : <ActionButton label={item.mandatory ? 'Complete' : 'Skip'} primary={item.mandatory} onPress={() => completeRemoteChecklist(item)} />}
            </View>) : tasks(job).map((task, index) => <View key={task} style={styles.row}>
              <Text style={[styles.body, styles.rowText]}>{task}</Text>
              {job.stage === 'In workshop' && index === job.done
                ? <ActionButton label={index === tasks(job).length - 1 ? 'Hand off' : 'Mark done'} primary onPress={() => update()} />
                : <Text style={styles.muted}>{index < job.done ? 'Done' : 'Pending'}</Text>}
            </View>)}
            {job.remoteId && remoteChecklist.length === 0 && <ActionButton label="Reload checklist" onPress={() => getJobChecklist(session.membership!.shopId, job.remoteId!, session.accessToken).then(setRemoteChecklist).catch(() => Alert.alert('Checklist unavailable', 'Try again later.'))} />}
          </>}
          {owner[job.stage] === role && actionLabels[job.stage] &&
            <ActionButton primary label={actionLabels[job.stage]!} onPress={() => update()} />}
        </> : <>
          <Text style={styles.title}>{tab === 'Register' ? 'Register' : role === 'Technician' ? 'My queue' : role === 'Finance' ? 'Collections' : 'Jobs'}</Text>
          <Text style={styles.muted}>Surface Works · {department}</Text>
          {tab === 'Register' ? rows(visible) : <>
            {role !== 'Technician' && role !== 'Finance' && <View style={styles.metrics}>
              {([['Ongoing', active.length], ['Completed', visible.length - active.length], ['Total', visible.length]] as const).map(([label, value]) =>
                <Card key={label} className="flex-1 gap-[5px]"><Text style={styles.muted}>{label}</Text><Text style={styles.name}>{value}</Text></Card>)}
            </View>}
            {role !== 'Owner' && <><Text style={styles.heading}>Needs your action</Text>{rows(mine)}</>}
            {role !== 'Finance' && <><Text style={styles.heading}>Workshop progress · {progress.length}</Text>{rows(progress)}</>}
          </>}
        </>}
    </ScrollView>
    {role === 'Manager' && tab === 'Jobs' && !intake && !job &&
      <Button variant="custom"
        accessibilityRole="button"
        accessibilityLabel="Start vehicle check-in"
        onPress={() => { setDraft(empty); setSelectedWorks([]); setIntake(true); }}
        style={styles.fab}
      >
        <Text style={styles.fabText}>+</Text>
      </Button>}
    <View style={styles.navIsland}>
      <Button variant="custom" accessibilityRole="button" onPress={() => { leaveJob(); setTab('Jobs'); }} style={[styles.navButton, tab === 'Jobs' && styles.navButtonActive]}>
        <Text style={[styles.navText, tab === 'Jobs' && styles.navTextActive]}>{role === 'Technician' ? 'My queue' : 'Jobs'}</Text>
      </Button>
      <Button variant="custom" accessibilityRole="button" onPress={() => { leaveJob(); setTab('Register'); }} style={[styles.navButton, tab === 'Register' && styles.navButtonActive]}>
        <Text style={[styles.navText, tab === 'Register' && styles.navTextActive]}>Register</Text>
      </Button>
    </View>
  </SafeAreaView>;
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [startupError, setStartupError] = useState('');
  useEffect(() => {
    async function restoreSession() {
      try {
        const token = await getStoredToken();
        if (token) setSession(await loadSession(token));
      } catch (error) {
        setStartupError(error instanceof Error ? error.message : 'Could not restore your account.');
      } finally {
        setLoading(false);
      }
    }

    void restoreSession();
  }, []);
  if (loading) return <SafeAreaProvider><SafeAreaView style={styles.safe}><Text style={styles.body}>Loading account…</Text></SafeAreaView></SafeAreaProvider>;
  return <SafeAreaProvider>{session ? <Workshop session={session} /> : <Login onSignedIn={setSession} startupError={startupError} />}</SafeAreaProvider>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#141814' },
  loginContent: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 12, borderBottomWidth: 1, borderColor: '#313a2f' },
  identity: { alignItems: 'flex-end', gap: 6 },
  brand: { color: '#dcff91', fontWeight: '900', fontStyle: 'italic', fontSize: 23 },
  title: { color: '#f4f7ef', fontSize: 34, fontWeight: '800' },
  heading: { color: '#f4f7ef', fontSize: 17, fontWeight: '800', marginTop: 8 },
  name: { color: '#f4f7ef', fontSize: 16, fontWeight: '800' },
  body: { color: '#f4f7ef', fontSize: 15 },
  muted: { color: '#aebbac', fontSize: 13 },
  warning: { color: '#ffbf80' },
  content: { padding: 18, paddingBottom: 92, gap: 12 },
  metrics: { flexDirection: 'row', gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderColor: '#313a2f' },
  rowText: { flex: 1, gap: 4 },
  backButton: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 36, paddingHorizontal: 4 },
  backButtonText: { color: '#d4fa87', fontSize: 30, lineHeight: 32, fontWeight: '400' },
  backButtonLabel: { color: '#d4fa87', fontSize: 14, fontWeight: '800' },
  photoCard: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 14, backgroundColor: '#202920', borderWidth: 1, borderColor: '#394936' },
  cameraCircle: { width: 46, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center', backgroundColor: '#d4fa87' },
  cameraIcon: { fontSize: 22 },
  photoPreview: { width: 46, height: 46, borderRadius: 10 },
  photoCopy: { flex: 1, gap: 2 },
  photoTitle: { color: '#f4f7ef', fontSize: 14, fontWeight: '800' },
  photoAction: { color: '#d4fa87', fontSize: 13, fontWeight: '800' },
  workSection: { gap: 8 },
  workHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  workGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  workOption: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 12, borderRadius: 12, backgroundColor: '#242c23', borderWidth: 1, borderColor: '#303b2f' },
  workOptionSelected: { backgroundColor: '#d4fa87', borderColor: '#d4fa87' },
  workCheck: { color: '#d4fa87', fontSize: 18, fontWeight: '800' },
  workCheckSelected: { color: '#172015' },
  workText: { color: '#d8e2d4', fontSize: 13, fontWeight: '700' },
  workTextSelected: { color: '#172015' },
  technicianList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  technicianOption: { minWidth: 96, minHeight: 44, paddingHorizontal: 16, borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: '#242c23', borderWidth: 1, borderColor: '#303b2f' },
  technicianOptionSelected: { backgroundColor: '#d4fa87', borderColor: '#d4fa87' },
  technicianText: { color: '#d8e2d4', fontWeight: '800' },
  technicianTextSelected: { color: '#172015' },
  fab: { position: 'absolute', zIndex: 2, alignSelf: 'center', bottom: 88, width: 62, height: 62, borderRadius: 31, backgroundColor: '#d4fa87', justifyContent: 'center', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
  fabText: { color: '#172015', fontSize: 34, lineHeight: 36, fontWeight: '500', marginTop: -2 },
  footer: { flexDirection: 'row', justifyContent: 'space-around', flexWrap: 'wrap', gap: 5, padding: 8, borderTopWidth: 1, borderColor: '#313a2f' },
  navIsland: { flexDirection: 'row', alignItems: 'center', gap: 5, marginHorizontal: 18, marginBottom: 10, padding: 5, borderRadius: 24, backgroundColor: '#242c23', borderWidth: 1, borderColor: '#354130' },
  navButton: { flex: 1, minHeight: 48, paddingHorizontal: 8, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
  navButtonActive: { backgroundColor: '#d4fa87' },
  navText: { color: '#d8e2d4', fontSize: 14, fontWeight: '800' },
  navTextActive: { color: '#172015' },
  previewPanel: { marginHorizontal: 18, marginBottom: 8, padding: 10, borderRadius: 18, backgroundColor: '#1d241c', borderWidth: 1, borderColor: '#354130' },
  previewLabel: { color: '#aebbac', fontSize: 12, fontWeight: '800', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 },
  previewRoles: { flexDirection: 'row', gap: 6 },
  roleButton: { flex: 1, minHeight: 40, paddingHorizontal: 4, borderRadius: 12, justifyContent: 'center', alignItems: 'center', backgroundColor: '#242c23' },
  roleButtonActive: { backgroundColor: '#d4fa87' },
  roleText: { color: '#d8e2d4', fontSize: 12, fontWeight: '800' },
  roleTextActive: { color: '#172015' },
  field: { gap: 6 },
});
