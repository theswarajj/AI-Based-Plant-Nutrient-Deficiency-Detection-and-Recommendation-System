import { beforeEach, describe, expect, it } from 'vitest';
import { INITIAL_SCANS, INITIAL_USERS } from '@/data/mockData';
import { useAppStore } from './useAppStore';

describe('useAppStore editable farmer & admin profiles', () => {
  beforeEach(() => {
    useAppStore.setState({
      currentUserId: 'usr-admin-1',
      impersonateUserId: null,
      language: 'EN',
      users: INITIAL_USERS.map((u) => ({
        ...u,
        crops: [...u.crops],
        plots: u.plots.map((p) => ({ ...p })),
      })),
      scans: INITIAL_SCANS.map((s) => ({ ...s })),
      backendHealth: { connected: false, device: 'DEMO', cropsReady: 8 },
    });
  });

  it('edits all farmer profile fields and cascades renamed farmerName across matching scans', () => {
    const store = useAppStore.getState();
    const originalFarmer = store.users.find((u) => u.id === 'usr-farmer-1')!;
    const matchingScansBefore = store.scans.filter((s) => s.farmerName === originalFarmer.name).length;
    expect(matchingScansBefore).toBeGreaterThan(0);

    store.updateUserProfile('usr-farmer-1', {
      name: 'Arjun Menon',
      contact: 'arjun.menon@fertileaf.ai',
      location: 'Palakkad, Kerala',
      language: 'ML',
      crops: ['rice', 'banana'],
      notes: 'Organic drip irrigation block',
    });

    const updated = useAppStore.getState();
    const farmer = updated.users.find((u) => u.id === 'usr-farmer-1')!;
    expect(farmer.name).toBe('Arjun Menon');
    expect(farmer.contact).toBe('arjun.menon@fertileaf.ai');
    expect(farmer.location).toBe('Palakkad, Kerala');
    expect(farmer.language).toBe('ML');
    expect(farmer.crops).toEqual(['rice', 'banana']);
    expect(farmer.notes).toBe('Organic drip irrigation block');

    const matchingScansAfter = updated.scans.filter((s) => s.farmerName === 'Arjun Menon').length;
    expect(matchingScansAfter).toBe(matchingScansBefore);
    expect(updated.scans.some((s) => s.farmerName === originalFarmer.name)).toBe(false);
  });

  it('edits admin profile fields and syncs language when editing the signed-in user', () => {
    useAppStore.getState().updateUserProfile('usr-admin-1', {
      name: 'Dr. Kavya Nair',
      contact: 'kavya.admin@fertileaf.ai',
      location: 'ICAR Field Station, Thrissur',
      language: 'HI',
      crops: ['coffee', 'rice', 'tomato'],
      notes: 'Lead Plant Pathologist',
    });

    const state = useAppStore.getState();
    const admin = state.users.find((u) => u.id === 'usr-admin-1')!;
    expect(admin.name).toBe('Dr. Kavya Nair');
    expect(admin.contact).toBe('kavya.admin@fertileaf.ai');
    expect(admin.location).toBe('ICAR Field Station, Thrissur');
    expect(admin.language).toBe('HI');
    expect(admin.notes).toBe('Lead Plant Pathologist');
    expect(state.language).toBe('HI');
  });

  it('ignores blank name or contact edits without corrupting existing user data', () => {
    const before = useAppStore.getState().users.find((u) => u.id === 'usr-farmer-2')!;
    useAppStore.getState().updateUserProfile('usr-farmer-2', {
      name: '   ',
      contact: 'new@fertileaf.ai',
    });
    const after = useAppStore.getState().users.find((u) => u.id === 'usr-farmer-2')!;
    expect(after.name).toBe(before.name);
    expect(after.contact).toBe(before.contact);
  });

  it('creates new farmer/admin accounts and blocks self-deletion while permitting deletion of other profiles', () => {
    const createdAdmin = useAppStore.getState().createUserAccount({
      name: 'Dr. Rohan Kulkarni',
      contact: 'rohan.k@fertileaf.ai',
      role: 'admin',
      status: 'active',
      location: 'Pune Research Bench',
      crops: ['tomato', 'eggplant'],
      plots: [],
      language: 'MR',
      notes: 'Regional Agronomy Lead',
    });

    expect(createdAdmin.role).toBe('admin');
    expect(useAppStore.getState().users.some((u) => u.id === createdAdmin.id)).toBe(true);

    // Attempt to delete currently signed-in admin (usr-admin-1) must be a no-op
    useAppStore.getState().deleteUserAccount('usr-admin-1');
    expect(useAppStore.getState().users.some((u) => u.id === 'usr-admin-1')).toBe(true);

    // Deleting another user succeeds cleanly
    useAppStore.getState().deleteUserAccount(createdAdmin.id);
    expect(useAppStore.getState().users.some((u) => u.id === createdAdmin.id)).toBe(false);
  });

  it('supports adding, editing, and deleting plots for a user', () => {
    useAppStore.getState().addPlotToUser('usr-farmer-1', {
      id: 'plot-custom-1',
      name: 'South Terrace',
      crop: 'coffee',
      areaValue: 2.2,
      unit: 'acre',
    });

    let farmer = useAppStore.getState().users.find((u) => u.id === 'usr-farmer-1')!;
    expect(farmer.plots.some((p) => p.id === 'plot-custom-1' && p.name === 'South Terrace')).toBe(true);

    useAppStore.getState().updateUserPlot('usr-farmer-1', {
      id: 'plot-custom-1',
      name: 'South Arabica Slope',
      crop: 'coffee',
      areaValue: 3.5,
      unit: 'ha',
    });

    farmer = useAppStore.getState().users.find((u) => u.id === 'usr-farmer-1')!;
    const updatedPlot = farmer.plots.find((p) => p.id === 'plot-custom-1')!;
    expect(updatedPlot.name).toBe('South Arabica Slope');
    expect(updatedPlot.areaValue).toBe(3.5);
    expect(updatedPlot.unit).toBe('ha');

    useAppStore.getState().deleteUserPlot('usr-farmer-1', 'plot-custom-1');
    farmer = useAppStore.getState().users.find((u) => u.id === 'usr-farmer-1')!;
    expect(farmer.plots.some((p) => p.id === 'plot-custom-1')).toBe(false);
  });
});
