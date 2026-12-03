import type { CustomIconMap } from "core/IconTheme/custom-icons";
import type { DetailsSnapshot } from "features/Details/Details.d";
import type { DirectoryNodeView } from "state/application-store";

export interface FolderContentsProps {
  items: readonly DirectoryNodeView[];
  iconTheme: string;
  customIconMap: CustomIconMap;
  layerOptions: DetailsSnapshot["layers"];
  onSelect: (path: string) => void;
}
