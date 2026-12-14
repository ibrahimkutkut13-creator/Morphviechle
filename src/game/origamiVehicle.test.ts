import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  DEFAULT_COURIER_SETTINGS,
  normalizeCourierSettings,
} from './deliverySettings';
import {
  computeKinpakuFleckStrength,
  computeOrigamiCreaseThresholdDeg,
  computeOrigamiPaperColor,
  selectCreaseEdgeStyle,
  shouldApplyOrigamiToMesh,
} from '../world/origamiVehicleLogic';
import { createOrigamiVehicleStyleController } from '../world/origamiVehicleShader';
import { createCourierMotorcycleRig } from '../world/motorcycleRig';

describe('Origami Vehicle Paper Style & Settings', () => {
  it('defaults Morphing Looks to kaze (no origami/paper shaders) and allows toggling to paper', () => {
    assert.equal(DEFAULT_COURIER_SETTINGS.morphLook, 'kaze');
    assert.equal(DEFAULT_COURIER_SETTINGS.origamiVehicles, false);

    // Legacy saved settings without morphLook default cleanly to 'kaze' (origami off)
    const fromLegacy = normalizeCourierSettings({ dropMode: 'park' });
    assert.equal(fromLegacy.morphLook, 'kaze');
    assert.equal(fromLegacy.origamiVehicles, false);

    // Explicitly selecting Origami Paper enables origamiVehicles cleanly
    const paperMode = normalizeCourierSettings({
      ...DEFAULT_COURIER_SETTINGS,
      morphLook: 'paper',
    });
    assert.equal(paperMode.morphLook, 'paper');
    assert.equal(paperMode.origamiVehicles, true);
  });

  it('filters vehicle solid body meshes while skipping shadows, additive flames, and outlines', () => {
    assert.equal(
      shouldApplyOrigamiToMesh({
        name: 'bikeFairing',
        isCelOutline: false,
        isOrigamiCrease: false,
        isAdditiveBlending: false,
        transparent: false,
        opacity: 1,
        depthWrite: true,
        isShadowOrGlow: false,
      }),
      true,
    );

    assert.equal(
      shouldApplyOrigamiToMesh({
        name: 'contactShadow',
        isCelOutline: false,
        isOrigamiCrease: false,
        isAdditiveBlending: false,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        isShadowOrGlow: false,
      }),
      false,
    );

    assert.equal(
      shouldApplyOrigamiToMesh({
        name: 'afterburnerFlame',
        isCelOutline: false,
        isOrigamiCrease: false,
        isAdditiveBlending: true,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        isShadowOrGlow: false,
      }),
      false,
    );

    assert.equal(
      shouldApplyOrigamiToMesh({
        name: 'bodyPart',
        isCelOutline: true,
        isOrigamiCrease: false,
        isAdditiveBlending: false,
        transparent: false,
        opacity: 1,
        depthWrite: true,
        isShadowOrGlow: false,
      }),
      false,
    );
  });

  it('lifts dark metallic colors into legible matte cardstock and picks delicate crease edges', () => {
    const darkTire = computeOrigamiPaperColor(0.03, 0.03, 0.04);
    assert.ok(darkTire.luminance > 0.1, 'dark tire should lift slightly to readable charcoal cardstock');
    const darkCrease = selectCreaseEdgeStyle(darkTire.luminance);
    assert.equal(darkCrease.colorHex, 0xf7f1e3, 'dark cardstock gets soft ivory crease highlights');

    const brightWing = computeOrigamiPaperColor(0.95, 0.95, 0.98);
    assert.ok(brightWing.luminance > 0.92, 'bright white paper stays clean luminous pearl white');
    const brightCrease = selectCreaseEdgeStyle(brightWing.luminance);
    assert.equal(brightCrease.colorHex, 0x7b8899, 'bright paper gets refined soft cool-pearl fold seams');
  });

  it('scales crease edge angle thresholds cleanly by mesh vertex count', () => {
    assert.equal(computeOrigamiCreaseThresholdDeg(120), 24);
    assert.equal(computeOrigamiCreaseThresholdDeg(300), 32);
    assert.equal(computeOrigamiCreaseThresholdDeg(800), 40);
    assert.equal(computeOrigamiCreaseThresholdDeg(2400), 48);
  });

  it('computes calibrated Kinpaku gold-leaf fleck strength favoring rich colored and dark Washi sheets', () => {
    const richCrimson = computeKinpakuFleckStrength(0.32, 0.85);
    const pureSnow = computeKinpakuFleckStrength(0.96, 0.04);
    assert.ok(richCrimson > pureSnow, 'saturated crimson Washi should showcase stronger Kinpaku gold flecks than snow-white paper');
    assert.ok(richCrimson <= 1 && pureSnow >= 0);
  });

  it('upgrades the motorcycle rig cleanly and toggles origami paper shader losslessly', () => {
    const moto = createCourierMotorcycleRig();
    const origami = createOrigamiVehicleStyleController();

    moto.setVisible(true);
    moto.update({
      x: 1,
      y: 0.2,
      z: -4,
      yaw: 0.3,
      pitch: 0,
      roll: 0,
      steerAngle: 0.25,
      wheelAngle: 4.5,
      wheeliePitch: 0.42,
      speed: 24,
      boostTimer: 0.6,
      brakeIntensity: 0,
      elapsed: 1.5,
      dt: 0.016,
      wheelieBalance: 0.6,
      wheelieRisk: 0.15,
      wheelieWobble: 0.12,
    });

    assert.ok(moto.tailMountAnchor.position.y > 0.85, 'tailMountAnchor should stay perched on tail cowling');

    const noseFairing = moto.root.getObjectByName('bikeNoseFairing') as THREE.Mesh | undefined;
    const shadowDisc = moto.root.getObjectByName('motorcycleContactShadow') as THREE.Mesh | undefined;
    assert.ok(noseFairing, 'upgraded motorcycle should contain bikeNoseFairing');
    assert.ok(shadowDisc, 'upgraded motorcycle should contain motorcycleContactShadow');

    const origNoseMat = noseFairing.material;
    const origShadowMat = shadowDisc.material;

    origami.applyToRoot(moto.root, true);
    const paperMat = noseFairing.material as THREE.MeshStandardMaterial;
    assert.notEqual(paperMat, origNoseMat, 'body fairing should switch to origami paper material');
    assert.equal(paperMat.flatShading, true, 'origami material must use flat shading');
    assert.ok(paperMat.roughnessMap, 'origami material must include fibrous paper roughness map');
    assert.equal(paperMat.customProgramCacheKey(), 'fuyukaze_origami_master_v5');
    assert.equal(shadowDisc.material, origShadowMat, 'contact shadow must remain untouched by origami shader');

    origami.refreshColorsOnRoot(moto.root);
    origami.setMorphPulse(0.65);

    // Toggle back to standard PBR — must restore exact original material reference
    origami.applyToRoot(moto.root, false);
    assert.equal(noseFairing.material, origNoseMat, 'toggling origami off must losslessly restore PBR material');

    origami.disposeOnRoot(moto.root);
    origami.dispose();
    moto.dispose();
  });
});
