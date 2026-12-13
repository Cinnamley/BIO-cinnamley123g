import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCustom3TunnelState,
  computeTunnelCardPose,
} from './custom3MemoryTunnel3d';

describe('Ep.Custom 3 Act V 3D Memory Tunnel Math', () => {
  it('stays strictly dormant before Act V (91.43s) and after the 02:08 singularity fade', () => {
    for (const t of [0, 18.3, 32.0, 56.1, 80.0, 91.0, 129.0]) {
      const st = computeCustom3TunnelState(t);
      assert.equal(st.active, false, `Expected dormant tunnel at t=${t}`);
      assert.equal(st.intensity, 0);
      assert.equal(st.singularityFlash, 0);
    }
  });

  it('activates cleanly during Overdrive I (91.43s+), accelerates in Max Velocity (109.71s+), and collapses into 02:08.00 singularity', () => {
    const overdriveI = computeCustom3TunnelState(96.0);
    const maxVel = computeCustom3TunnelState(115.0);
    const collapse = computeCustom3TunnelState(127.85);
    const deadStop = computeCustom3TunnelState(128.0);

    assert.equal(overdriveI.active, true);
    assert.ok(overdriveI.intensity > 0.45 && overdriveI.velocity > 2.2);

    assert.equal(maxVel.active, true);
    assert.ok(maxVel.velocity > overdriveI.velocity * 1.4, 'Max Velocity should accelerate tunnel');
    assert.ok(maxVel.intensity > overdriveI.intensity);

    assert.ok(collapse.collapseProgress > 0.65, 'Tunnel must radially collapse right before 02:08');
    assert.ok(deadStop.singularityFlash > 0.85, 'Singularity core line must peak at 02:08.00');
  });

  it('keeps bilateral tunnel cards clear of the center axis until radial collapse pulls them inward', () => {
    for (let i = 0; i < 18; i++) {
      const openPose = computeTunnelCardPose(i, 0.35, 0, 0.5, 10.0);
      assert.ok(Number.isFinite(openPose.x) && Number.isFinite(openPose.y) && Number.isFinite(openPose.z));
      assert.ok(Math.abs(openPose.x) >= 3.2, `Card ${i} must clear center screen (|x|=${Math.abs(openPose.x)})`);

      const collapsedPose = computeTunnelCardPose(i, 0.35, 1.0, 0.5, 10.0);
      assert.ok(Math.abs(collapsedPose.x) < 0.01, 'Collapsed cards must converge radially onto x=0');
      assert.ok(Math.abs(collapsedPose.y - 0.24) < 0.01, 'Collapsed cards must converge onto screen center y=0.24');
    }
  });
});
