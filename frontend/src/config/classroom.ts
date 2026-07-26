export interface Student {
  name: string;
  address: string;
  color: string;
}

export const TEACHER = {
  name: "Jude",
  address: "0x5a2B2D2D2CDE963a38ad2a861658900c74cdfB22",
};

export const STUDENTS: Student[] = [
  { name: "Daniel Adebayo", address: "0x93026d330dC3769b2D7b4109abCA5e6F839D3375", color: "#d4a017" },
  { name: "Zainab Musa", address: "0xf9011653164FBD945b9a40D103b7fEd7D6cf2EBd", color: "#ec4899" },
  { name: "Chinedu Nwosu", address: "0x687946eBaE6726dcba35DCFf3E2DbC0F90A8F76c", color: "#0d9488" },
  { name: "Temilade Ogunleye", address: "0x53720975030daCBa91AF76522Ed735007fb3648F", color: "#dc2626" },
  { name: "Ibrahim Bello", address: "0x3782f7aEb287Bd2366E0CC5B9Da13Fc8cEe6B1A6", color: "#16a34a" },
  { name: "Favour Ekanem", address: "0xBf71111B8e6E07C28183128D3834E7EFC73Db7f9", color: "#2563eb" },
  { name: "Samuel Obi", address: "0x2BE79c33C280c347ED3dfc44ba2dE4D0865BE0c0", color: "#9333ea" },
];

export function studentByAddress(address: string): Student | undefined {
  const lower = address.toLowerCase();
  return STUDENTS.find((s) => s.address.toLowerCase() === lower);
}

export function initialsFor(name: string): string {
  return name.trim().charAt(0).toUpperCase();
}

function shortAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

export function colorForAddress(address: string): string {
  let hash = 0;
  for (const char of address.toLowerCase()) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  const hue = hash % 360;
  return `hsl(${hue}, 62%, 45%)`;
}

/** Resolves a display entry for any address, falling back to a generated
 * name/color/initials when the address isn't in the known roster config
 * (e.g. a student added at runtime via the "Add a student" form). */
export function displayInfoFor(address: string): Student & { initials: string } {
  const known = studentByAddress(address);
  if (known) return { ...known, initials: initialsFor(known.name) };
  const short = shortAddress(address);
  return {
    name: short,
    address,
    color: colorForAddress(address),
    initials: address.slice(2, 4).toUpperCase(),
  };
}
