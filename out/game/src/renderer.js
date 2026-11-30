import * as THREE from '../vendor/three.module.js';
import { buildMesh } from './mesher.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0c1828);
    this.scene.fog = new THREE.Fog(0x0c1828, 35, 90);

    this.camera = new THREE.PerspectiveCamera(70, 1, 0.1, 200);
    this.camera.position.set(0, 10, 20);
    this.camera.up.set(0, 1, 0);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    // Lighting
    const ambient = new THREE.AmbientLight(0x90a8c0, 0.65);
    this.scene.add(ambient);
    this.sun = new THREE.DirectionalLight(0xffeedd, 1.0);
    this.sun.position.set(20, 30, 15);
    this.scene.add(this.sun);

    this.addStars();

    this.gravityDir = [0, -1, 0];
    this.currentUp = [0, 1, 0];
    this.targetUp = [0, 1, 0];
    this.mesh = null;
  }

  addStars() {
    const geo = new THREE.BufferGeometry();
    const verts = [];
    for (let i = 0; i < 1200; i++) {
      const r = 100 + Math.random() * 40;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      verts.push(
        r * Math.sin(phi) * Math.cos(theta),
        r * Math.sin(phi) * Math.sin(theta),
        r * Math.cos(phi)
      );
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.35, sizeAttenuation: true, transparent: true, opacity: 0.8 });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  updateMesh(world) {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
    }
    const { positions, normals, colors, indices } = buildMesh(world);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    mat.flatShading = true;
    this.mesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.mesh);
  }

  setGravityRotation(gravityDir) {
    this.gravityDir = gravityDir.slice();
    this.targetUp = [-gravityDir[0], -gravityDir[1], -gravityDir[2]];
  }

  update(dt) {
    // Ease the camera's up vector toward the gravity-relative up so the
    // quarter-turn reads as a turn rather than a jump cut.
    const k = Math.min(1, dt * 3.5);
    this.currentUp[0] += (this.targetUp[0] - this.currentUp[0]) * k;
    this.currentUp[1] += (this.targetUp[1] - this.currentUp[1]) * k;
    this.currentUp[2] += (this.targetUp[2] - this.currentUp[2]) * k;
    const l = Math.hypot(this.currentUp[0], this.currentUp[1], this.currentUp[2]) || 1;
    this.camera.up.set(this.currentUp[0] / l, this.currentUp[1] / l, this.currentUp[2] / l);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}