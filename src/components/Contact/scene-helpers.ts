import { CanvasTexture, CylinderGeometry, Mesh, SRGBColorSpace, Vector3 } from 'three';
import type { BufferGeometry, Material, Texture } from 'three';

// small building blocks shared by the site's 3D scenes

export type Position = [x: number, y: number, z: number];

export const QUARTER_TURN = Math.PI / 2;
export const ROUND_SEGMENTS = 24;

const UP = new Vector3(0, 1, 0);

export function at(geometry: BufferGeometry, material: Material, position: Position): Mesh {
	const mesh = new Mesh(geometry, material);
	mesh.position.set(...position);
	return mesh;
}

export function disposeMesh(mesh: Mesh) {
	mesh.geometry.dispose();
	const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
	materials.forEach((material) => material.dispose());
}

/** A round bar running from one point to another. */
export function tube(from: Position, to: Position, radius: number, material: Material): Mesh {
	const start = new Vector3(...from);
	const end = new Vector3(...to);
	const mesh = new Mesh(
		new CylinderGeometry(radius, radius, start.distanceTo(end), ROUND_SEGMENTS),
		material
	);
	mesh.position.copy(start).add(end).multiplyScalar(0.5);
	mesh.quaternion.setFromUnitVectors(UP, end.sub(start).normalize());
	return mesh;
}

export function drawnTexture(
	width: number,
	height: number,
	draw: (pen: CanvasRenderingContext2D) => void
): Texture {
	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const pen = canvas.getContext('2d');
	if (!pen) throw new Error('This browser cannot draw the scene textures');
	draw(pen);
	const texture = new CanvasTexture(canvas);
	// the colours were picked as screen colours; unmarked, they would render paler than drawn
	texture.colorSpace = SRGBColorSpace;
	return texture;
}

/** A round patch that is solid in the middle and fades to nothing at its edge. */
export function fadingSpotTexture(rgb: string, strength: number): Texture {
	return drawnTexture(128, 128, (pen) => {
		const fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
		fade.addColorStop(0, `rgba(${rgb}, ${strength})`);
		fade.addColorStop(1, `rgba(${rgb}, 0)`);
		pen.fillStyle = fade;
		pen.fillRect(0, 0, 128, 128);
	});
}
