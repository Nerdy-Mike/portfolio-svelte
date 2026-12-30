export type IProjectType =
	| 'ecommerce'
	| 'landing-page'
	| 'react-native'
	| 'internal-tool'
	| 'internal-dashboard'
	| 'ai-saas';
export type IProjectRenderType = 'web' | 'mobile';

export interface Writing {
	title: string;
	href: string;
}

export interface CaseStudy {
	problem: string;
	decisions: string[];
	// non-empty: the first result is the line shown on the card face
	results: [string, ...string[]];
	writing?: Writing[];
}

export interface Project {
	id: string;
	company: string;
	project: string;
	type: IProjectType;
	renderType: IProjectRenderType;
	description: string;
	role: string;
	teamSize: number;
	techStack: string;
	duration: string;
	year: string;
	showCase?: string;
	appStore?: string;
	playStore?: string;
	responsibilities: string[];
	caseStudy?: CaseStudy;
	folder: string;
	files: string[];
}
