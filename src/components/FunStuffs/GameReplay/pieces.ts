import { Mesh, MeshPhysicalMaterial, MeshStandardMaterial } from 'three';
import type { BufferGeometry, Material, Object3D } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

// The six piece shapes of the Poly Haven "Chess Set" by Riley Queen, public domain (CC0),
// https://polyhaven.com/a/chess_set. The file holds shapes only, with no textures, named
// king, queen, rook, bishop, knight and pawn, and sized so that one unit is one square of
// the board. Each shape faces the viewer.
import piecesFile from './chess-pieces.glb?url';
import type { Colour, PieceKind } from './replay';

// The chess pieces that stand on the 3D board: sculpted shapes read from a model file, in
// white porcelain for one player and dark steel for the other.

export interface PieceSet {
	/**
	 * A new piece, standing on the ground at the middle of its square and facing the other
	 * player's side of the board.
	 */
	make(colour: Colour, kind: PieceKind): Object3D;
	dispose(): void;
}

const MODEL_NAMES: Record<PieceKind, string> = {
	k: 'king',
	q: 'queen',
	r: 'rook',
	b: 'bishop',
	n: 'knight',
	p: 'pawn'
};
const KINDS: PieceKind[] = ['k', 'q', 'r', 'b', 'n', 'p'];

const HALF_TURN = Math.PI;
// white plays up the board, away from the viewer, so its pieces are turned round to face that way
const FACING: Record<Colour, number> = { w: HALF_TURN, b: 0 };

function porcelain(): MeshPhysicalMaterial {
	return new MeshPhysicalMaterial({
		color: 0xf4f7ff,
		roughness: 0.3,
		clearcoat: 1,
		clearcoatRoughness: 0.1,
		emissive: 0x38e1f5,
		emissiveIntensity: 0.12
	});
}

function darkSteel(): MeshStandardMaterial {
	return new MeshStandardMaterial({ color: 0x3a4262, metalness: 0.85, roughness: 0.32 });
}

/** Reads the piece shapes out of the model file. Throws when a piece is missing from it. */
async function loadShapes(): Promise<Record<PieceKind, BufferGeometry>> {
	const model = await new GLTFLoader().loadAsync(piecesFile);
	const shapeOf = (kind: PieceKind): BufferGeometry => {
		const found = model.scene.getObjectByName(MODEL_NAMES[kind]);
		if (!(found instanceof Mesh)) {
			throw new Error(`The chess set file has no ${MODEL_NAMES[kind]}`);
		}
		return found.geometry;
	};
	return {
		k: shapeOf('k'),
		q: shapeOf('q'),
		r: shapeOf('r'),
		b: shapeOf('b'),
		n: shapeOf('n'),
		p: shapeOf('p')
	};
}

/** Rejects when the model file cannot be fetched or does not hold all six pieces. */
export async function loadPieceSet(): Promise<PieceSet> {
	const shapes = await loadShapes();
	const materials: Record<Colour, Material> = { w: porcelain(), b: darkSteel() };

	return {
		make(colour, kind) {
			const piece = new Mesh(shapes[kind], materials[colour]);
			piece.rotation.y = FACING[colour];
			piece.castShadow = true;
			return piece;
		},
		dispose() {
			KINDS.forEach((kind) => shapes[kind].dispose());
			materials.w.dispose();
			materials.b.dispose();
		}
	};
}
