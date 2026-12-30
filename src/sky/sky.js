import * as THREE from "three";
import { DAY_DURATION_SECONDS, BIOME } from "../constants.js";
import { hash2D } from "../math/noise.js";

export class SkySystem {
  constructor(scene, mobTextures = null) {
    this.scene = scene;
    this.timeOfDay = 0.34; // Start in crisp morning sunlight
    this.dayCount = 1;
    this.weather = "clear"; // "clear" | "rain"
    this.weatherTimer = 180;

    this.skyDay = new THREE.Color(0x88baff);
    this.skyRain = new THREE.Color(0x526478);
    this.skySunset = new THREE.Color(0xf38b52);
    this.skyNight = new THREE.Color(0x090f24);
    this.waterFog = new THREE.Color(0x16427a);
    this.netherFog = new THREE.Color(0x360808);
    this.curColor = this.skyDay.clone();

    scene.background = this.curColor.clone();

    // Sun & Moon
    this.sun = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: mobTextures?.sun || null,
        fog: false,
      })
    );
    scene.add(this.sun);

    this.moon = new THREE.Mesh(
      new THREE.PlaneGeometry(13, 13),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        map: mobTextures?.moon || null,
        fog: false,
      })
    );
    scene.add(this.moon);

    // Stars
    const starPositions = [];
    for (let i = 0; i < 700; i++) {
      const theta = hash2D(i, 1, 7) * Math.PI * 2;
      const phi = Math.acos(hash2D(i, 2, 7) * 0.92 + 0.08);
      const r = 210;
      starPositions.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta)
      );
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPositions, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xffffff,
      size: 1.5,
      transparent: true,
      opacity: 0,
      fog: false,
    });
    this.stars = new THREE.Points(starGeo, this.starMat);
    scene.add(this.stars);

    // Blocky Minecraft Clouds (wrapped cleanly per cloud around player)
    this.cloudDrift = 0;
    this.cloudMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.84,
      fog: false,
    });
    this.clouds = new THREE.Group();
    for (let i = 0; i < 32; i++) {
      const w = 10 + Math.floor(hash2D(i, 11, 9) * 16);
      const d = 8 + Math.floor(hash2D(i, 13, 9) * 12);
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1.8, d), this.cloudMat);
      m.userData = {
        bx: (hash2D(i, 3, 9) - 0.5) * 280,
        by: 108 + (i % 3) * 0.6,
        bz: (hash2D(i, 5, 9) - 0.5) * 280,
      };
      m.position.set(m.userData.bx, m.userData.by, m.userData.bz);
      this.clouds.add(m);
    }
    scene.add(this.clouds);

    // Entity/Hand lighting helpers
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x556644, 1.2);
    scene.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(0xfff4de, 1.0);
    scene.add(this.sunLight);

    // Rain / Snow weather particle cloud around camera
    this.precipCount = 500;
    const precipPos = new Float32Array(this.precipCount * 3);
    for (let i = 0; i < this.precipCount; i++) {
      precipPos[i * 3] = (Math.random() - 0.5) * 26;
      precipPos[i * 3 + 1] = Math.random() * 20;
      precipPos[i * 3 + 2] = (Math.random() - 0.5) * 26;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(precipPos, 3));
    this.precipMat = new THREE.PointsMaterial({
      color: 0x8cb8ff,
      size: 0.22,
      transparent: true,
      opacity: 0.75,
    });
    this.precipMesh = new THREE.Points(pGeo, this.precipMat);
    this.precipMesh.visible = false;
    scene.add(this.precipMesh);
  }

  setWeather(mode) {
    this.weather = mode === "rain" ? "rain" : "clear";
    this.weatherTimer = this.weather === "rain" ? 90 + Math.random() * 90 : 200 + Math.random() * 220;
  }

  getSunFactor() {
    const angle = (this.timeOfDay - 0.25) * Math.PI * 2;
    const sy = Math.sin(angle);
    return THREE.MathUtils.clamp(sy * 2.2 + 0.45, 0.14, 1.0);
  }

  isNight() {
    const angle = (this.timeOfDay - 0.25) * Math.PI * 2;
    return Math.sin(angle) < -0.1;
  }

  setNamedTime(name) {
    switch (name) {
      case "day":
      case "morning":
        this.timeOfDay = 0.34;
        break;
      case "noon":
        this.timeOfDay = 0.5;
        break;
      case "sunset":
      case "dusk":
        this.timeOfDay = 0.74;
        break;
      case "night":
        this.timeOfDay = 0.85;
        break;
      case "midnight":
        this.timeOfDay = 0.0;
        break;
      default: {
        const num = Number(name);
        if (Number.isFinite(num)) this.timeOfDay = ((num % 24000) / 24000 + 1) % 1;
      }
    }
  }

  update(dt, playerPos, shaderUniforms, renderDistanceChunks, underwater = false, biome = BIOME.PLAINS, dimension = "overworld") {
    if (dimension === "nether") {
      this.sun.visible = false;
      this.moon.visible = false;
      this.stars.visible = false;
      this.clouds.visible = false;
      this.precipMesh.visible = false;
      this.scene.background.copy(this.netherFog);
      shaderUniforms.uFogColor.value.copy(this.netherFog);
      shaderUniforms.uFogNear.value = 16;
      shaderUniforms.uFogFar.value = Math.min(72, renderDistanceChunks * 13);
      shaderUniforms.uSkyIntensity.value = 0.36;
      shaderUniforms.uSkyTint.value.setRGB(1.0, 0.52, 0.42);
      this.sunLight.intensity = 0.35;
      this.hemi.intensity = 0.55;
      return;
    }

    this.stars.visible = true;
    this.clouds.visible = true;
    const prev = this.timeOfDay;
    this.timeOfDay = (this.timeOfDay + dt / DAY_DURATION_SECONDS) % 1;
    if (this.timeOfDay < prev) this.dayCount++;

    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      this.setWeather(this.weather === "clear" ? "rain" : "clear");
    }

    const angle = (this.timeOfDay - 0.25) * Math.PI * 2;
    const sy = Math.sin(angle);
    const cx = Math.cos(angle);
    const dayBlend = THREE.MathUtils.clamp(sy * 2.2 + 0.5, 0, 1);
    const duskBlend = Math.max(0, 1 - Math.abs(sy) * 4.5) * 0.6;
    const raining = this.weather === "rain" && biome !== BIOME.DESERT;

    this.sun.visible = !raining;
    this.moon.visible = !raining;
    this.sun.position.set(playerPos.x + cx * 190, playerPos.y + sy * 190, playerPos.z - 45);
    this.sun.lookAt(playerPos.x, playerPos.y, playerPos.z);
    this.moon.position.set(playerPos.x - cx * 190, playerPos.y - sy * 190, playerPos.z - 45);
    this.moon.lookAt(playerPos.x, playerPos.y, playerPos.z);

    this.curColor.copy(this.skyNight).lerp(this.skyDay, dayBlend).lerp(this.skySunset, duskBlend);
    if (raining) this.curColor.lerp(this.skyRain, 0.55 * dayBlend + 0.25);

    const fogDist = Math.max(40, renderDistanceChunks * 16 - 8);
    if (underwater) {
      this.scene.background.copy(this.waterFog);
      shaderUniforms.uFogColor.value.copy(this.waterFog);
      shaderUniforms.uFogNear.value = 3;
      shaderUniforms.uFogFar.value = 22;
    } else {
      this.scene.background.copy(this.curColor);
      shaderUniforms.uFogColor.value.copy(this.curColor);
      shaderUniforms.uFogNear.value = fogDist * (raining ? 0.35 : 0.55);
      shaderUniforms.uFogFar.value = fogDist * (raining ? 0.78 : 1.0);
    }

    const sunFactor = this.getSunFactor() * (raining ? 0.68 : 1.0);
    shaderUniforms.uSkyIntensity.value = sunFactor;
    shaderUniforms.uSunDir?.value.set(cx, sy, -0.24).normalize();
    shaderUniforms.uSkyTint.value
      .setRGB(1, 1, 1)
      .lerp(new THREE.Color(0xffb488), duskBlend * 0.85)
      .lerp(new THREE.Color(0x5577bb), (1 - dayBlend) * 0.62);

    this.starMat.opacity = raining ? 0 : Math.max(0, 1 - dayBlend * 1.45);
    this.stars.position.copy(playerPos);

    this.cloudDrift += dt * 1.6;
    this.cloudMat.color
      .setHex(0xffffff)
      .lerp(new THREE.Color(0xffb88c), duskBlend * 0.72)
      .lerp(new THREE.Color(0x64789c), (1 - dayBlend) * 0.68);
    if (raining) this.cloudMat.color.lerp(this.skyRain, 0.55);
    this.cloudMat.opacity = 0.35 + 0.52 * dayBlend;
    const span = 280;
    const half = span * 0.5;
    for (const m of this.clouds.children) {
      const ud = m.userData;
      const rx = ((((ud.bx + this.cloudDrift - playerPos.x) % span) + span + half) % span) - half;
      const rz = ((((ud.bz - playerPos.z) % span) + span + half) % span) - half;
      m.position.set(playerPos.x + rx, ud.by, playerPos.z + rz);
    }

    this.sunLight.position.set(cx * 80, Math.max(10, sy * 80), -30);
    this.sunLight.intensity = (0.2 + 0.95 * dayBlend) * (raining ? 0.65 : 1.0);
    this.hemi.intensity = (0.28 + 0.95 * dayBlend) * (raining ? 0.75 : 1.0);

    // Update rain/snow particles
    this.precipMesh.visible = raining && !underwater;
    if (this.precipMesh.visible) {
      const isSnow = biome === BIOME.TAIGA || biome === BIOME.SNOWY_MOUNTAINS;
      this.precipMat.color.setHex(isSnow ? 0xffffff : 0x7cb4ff);
      this.precipMat.size = isSnow ? 0.24 : 0.16;
      const fallSpeed = isSnow ? 3.2 : 16.0;
      const attr = this.precipMesh.geometry.getAttribute("position");
      for (let i = 0; i < this.precipCount; i++) {
        let py = attr.getY(i) - fallSpeed * dt;
        if (py < -4) py = 16;
        attr.setY(i, py);
      }
      attr.needsUpdate = true;
      this.precipMesh.position.set(playerPos.x, playerPos.y, playerPos.z);
    }
  }
}
