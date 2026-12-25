// Fictional local fixtures. These stable IDs also key the guest's saved items.
export type Title = { id: string; name: string; type: string; year: number | null; genres: string[]; art?: number; source?: "tmdb"; overview?: string; releaseDate?: string; posterUrl?: string; mediaType?: "movie" | "tv"; externalId?: number };
export const catalog: Title[] = [
  { id: "orbit-fall", name: "Orbit Fall", type: "Movie", year: 2026, genres: ["Sci-Fi", "Adventure"], art: 0 },
  { id: "paper-moon", name: "Paper Moon", type: "Anime", year: 2024, genres: ["Fantasy", "Romance"], art: 1 },
  { id: "after-midnight", name: "After Midnight", type: "Series", year: 2025, genres: ["Crime", "Thriller"], art: 2 },
  { id: "first-rain", name: "First Rain", type: "Movie", year: 2023, genres: ["Comedy", "Romance"], art: 3 },
  { id: "blue-below", name: "Blue Below", type: "Documentary", year: 2025, genres: ["Nature", "Adventure"], art: 4 },
  { id: "crimson-tide", name: "Crimson Ronin", type: "Anime", year: 2026, genres: ["Action", "Fantasy"], art: 5 },
  { id: "pines", name: "Among the Pines", type: "Series", year: 2024, genres: ["Thriller", "Mystery"], art: 6 },
  { id: "neon-city", name: "Neon City", type: "Movie", year: 2025, genres: ["Action", "Crime", "Thriller"], art: 7 },
  { id: "summit", name: "Above the Clouds", type: "Documentary", year: 2023, genres: ["Adventure", "Nature"], art: 8 },
];


export const genres = [...new Set(catalog.flatMap(t => t.genres))].sort();
export const types = [...new Set(catalog.map(t => t.type))];
