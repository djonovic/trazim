import { Image } from "expo-image";
import { useState } from "react";
import { Modal, Pressable, ScrollView } from "react-native";
import { T } from "@/ui";

/** Thumbnails that open the photo full screen. Shared by the profile. */
export function PhotoStrip({
  uris,
  label,
  closeLabel,
}: {
  uris: string[];
  label: (n: number) => string;
  closeLabel: string;
}) {
  const [open, setOpen] = useState<string | null>(null);
  if (!uris.length) return null;
  return (
    <>
      <ScrollView horizontal contentContainerStyle={{ gap: 8 }}>
        {uris.map((uri, index) => (
          <Pressable
            key={uri}
            onPress={() => setOpen(uri)}
            accessibilityRole="button"
            accessibilityLabel={label(index + 1)}
          >
            <Image
              source={{ uri }}
              style={{ width: 96, height: 96, borderRadius: 12 }}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={uri}
            />
          </Pressable>
        ))}
      </ScrollView>
      <Modal
        visible={open != null}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(null)}
      >
        <Pressable
          onPress={() => setOpen(null)}
          accessibilityRole="button"
          accessibilityLabel={closeLabel}
          style={{
            flex: 1,
            backgroundColor: "rgba(0,0,0,0.94)",
            justifyContent: "center",
            padding: 16,
          }}
        >
          {open ? (
            <Image
              source={{ uri: open }}
              style={{ width: "100%", height: "80%" }}
              contentFit="contain"
              cachePolicy="memory-disk"
            />
          ) : null}
          <T
            weight="bold"
            style={{ color: "#fff", textAlign: "center", marginTop: 12 }}
          >
            {closeLabel}
          </T>
        </Pressable>
      </Modal>
    </>
  );
}
