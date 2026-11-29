import * as ImagePicker from "expo-image-picker";
import * as WebBrowser from "expo-web-browser";
import { Image } from "expo-image";
import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import { useRequireUser } from "@/auth";
import { panelPath } from "@/config";
import { foldSearch } from "@trazim/shared";
import {
  LANGUAGES,
  addPhotoFiles,
  deletePhoto,
  languageName,
  loadEditor,
  loadPrivate,
  loadTaxonomy,
  makeCover,
  messengerFromStored,
  saveHours,
  savePrices,
  saveProfile,
  saveServices,
  type CityPick,
  type Editor,
  type MessengerMode,
  type ServicePick,
} from "@/data";
import { useNavTitle } from "@/chrome";
import { useI18n, type MessageKey } from "@/i18n";
import { colors } from "@/theme";
import {
  Body,
  Button,
  Card,
  Chip,
  Field,
  Loading,
  Notice,
  Segment,
  T,
  errorText,
} from "@/ui";

type Tab = "about" | "services" | "hours" | "prices" | "photos";
type PriceKind = Editor["prices"][number]["kind"];
type Unit = Editor["prices"][number]["unit"];

const TABS: { id: Tab; key: MessageKey }[] = [
  { id: "about", key: "about" },
  { id: "services", key: "services" },
  { id: "hours", key: "hours" },
  { id: "prices", key: "prices" },
  { id: "photos", key: "photos" },
];

const KINDS: { id: PriceKind; key: MessageKey }[] = [
  { id: "fixed", key: "kindFixed" },
  { id: "from", key: "kindFrom" },
  { id: "range", key: "kindRange" },
  { id: "on_request", key: "kindRequest" },
  { id: "free", key: "kindFree" },
];

const UNITS: { id: Unit; key: MessageKey }[] = [
  { id: "hour", key: "uHour" },
  { id: "m2", key: "uM2" },
  { id: "piece", key: "uPiece" },
  { id: "job", key: "uJob" },
  { id: "session", key: "uSession" },
  { id: "day", key: "uDay" },
  { id: "month", key: "uMonth" },
];

const WEEKDAYS = ["w1", "w2", "w3", "w4", "w5", "w6", "w7"] as const;

export default function ProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useRequireUser();
  const { t, locale } = useI18n();
  useNavTitle(t("profile"));
  const [tab, setTab] = useState<Tab>("about");
  const [editor, setEditor] = useState<Editor | null | undefined>(undefined);
  const [services, setServices] = useState<ServicePick[]>([]);
  const [cities, setCities] = useState<CityPick[]>([]);
  const [contacts, setContacts] = useState<Awaited<
    ReturnType<typeof loadPrivate>
  > | null>(null);
  const [contactsReady, setContactsReady] = useState(false);

  useEffect(() => {
    if (!auth.ready || !id) return;
    let active = true;
    Promise.all([loadEditor(id), loadTaxonomy(locale), loadPrivate(id)])
      .then(([next, tax, priv]) => {
        if (!active) return;
        setEditor(next);
        setServices(tax.services);
        setCities(tax.cities);
        setContacts(priv);
        setContactsReady(true);
      })
      .catch(() => {
        if (active) setEditor(null);
      });
    return () => {
      active = false;
    };
  }, [auth.ready, id, locale]);

  return (
    <View style={{ flex: 1 }}>
      <Segment
        items={TABS.map((item) => ({ id: item.id, label: t(item.key) }))}
        value={tab}
        onChange={(next) => setTab(next as Tab)}
      />
      {!auth.ready || editor === undefined ? (
        <Loading />
      ) : !editor ? (
        <View style={{ padding: 20 }}>
          <Notice text={t("notFound")} tone="muted" />
        </View>
      ) : tab === "about" ? (
        <About
          editor={editor}
          contacts={contacts}
          contactsReady={contactsReady}
          onSaved={(next) => setEditor({ ...editor, ...next })}
        />
      ) : tab === "services" ? (
        <Services
          editor={editor}
          services={services}
          cities={cities}
          onSaved={(patch) => setEditor({ ...editor, ...patch })}
        />
      ) : tab === "hours" ? (
        <Hours
          editor={editor}
          onSaved={(hours) => setEditor({ ...editor, hours })}
        />
      ) : tab === "prices" ? (
        <Prices
          editor={editor}
          onSaved={(prices) => setEditor({ ...editor, prices })}
        />
      ) : (
        <Photos
          editor={editor}
          onChange={(photos) => setEditor({ ...editor, photos })}
        />
      )}
    </View>
  );
}

function About({
  editor,
  contacts,
  contactsReady,
  onSaved,
}: {
  editor: Editor;
  contacts: Awaited<ReturnType<typeof loadPrivate>>;
  contactsReady: boolean;
  onSaved: (patch: Partial<Editor>) => void;
}) {
  const { t, locale } = useI18n();
  const [name, setName] = useState(editor.name);
  const [description, setDescription] = useState(editor.description);
  const [phone, setPhone] = useState(contacts?.phone ?? "");
  const [email, setEmail] = useState(contacts?.email ?? "");
  const [viber, setViber] = useState(
    messengerFromStored(contacts?.viber ?? null, contacts?.phone ?? null),
  );
  const [whatsapp, setWhatsapp] = useState(
    messengerFromStored(contacts?.whatsapp ?? null, contacts?.phone ?? null),
  );
  const [website, setWebsite] = useState(editor.website);
  const [instagram, setInstagram] = useState(editor.instagram);
  const [address, setAddress] = useState(editor.address);
  const [online, setOnline] = useState(editor.online);
  const [emergency, setEmergency] = useState(editor.emergency);
  const [languages, setLanguages] = useState(editor.languages);
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function save() {
    setPending(true);
    const code = await saveProfile(editor.id, {
      name,
      description,
      phone,
      viber,
      whatsapp,
      email,
      website,
      instagram,
      address,
      online,
      emergency,
      languages,
      includeContacts: Boolean(contacts),
    });
    setPending(false);
    setNote(code ? errorText(t, code) : t("saved"));
    if (!code) {
      onSaved({
        name: name.trim(),
        description: description.trim(),
        website,
        instagram,
        address,
        online,
        emergency,
        languages,
      });
    }
  }

  return (
    <Body>
      {contacts?.moderationNote && editor.status !== "active" ? (
        <Notice text={t("moderationNote", { note: contacts.moderationNote })} />
      ) : null}
      <Field
        label={t("name")}
        value={name}
        onChangeText={setName}
        maxLength={80}
      />
      <Field
        label={t("description")}
        value={description}
        onChangeText={setDescription}
        lines={5}
        maxLength={1500}
      />
      {contacts ? (
        <>
          <Field
            label={t("phone")}
            hint={t("phoneHint")}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <Messenger label={t("viber")} value={viber} onChange={setViber} />
          <Messenger
            label={t("whatsapp")}
            value={whatsapp}
            onChange={setWhatsapp}
          />
          <Field
            label={t("email")}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        </>
      ) : contactsReady ? (
        <Card>
          <Notice text={t("contactsUnavailable")} tone="muted" />
          <Button
            label={t("openPanel")}
            tone="ghost"
            onPress={() => WebBrowser.openBrowserAsync(panelPath(locale))}
          />
        </Card>
      ) : null}
      <Field
        label={t("website")}
        value={website}
        onChangeText={setWebsite}
        autoCapitalize="none"
      />
      <Field
        label={t("instagram")}
        value={instagram}
        onChangeText={setInstagram}
        autoCapitalize="none"
      />
      <Field
        label={t("address")}
        hint={t("addressHint")}
        value={address}
        onChangeText={setAddress}
      />
      <T>{t("languages")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {LANGUAGES.map((code) => {
          const on = languages.includes(code);
          return (
            <Chip
              key={code}
              label={languageName(code, locale)}
              on={on}
              onPress={() =>
                setLanguages(
                  on
                    ? languages.filter((item) => item !== code)
                    : [...languages, code],
                )
              }
            />
          );
        })}
      </View>
      <Chip
        label={t("online")}
        on={online}
        onPress={() => setOnline(!online)}
      />
      <Chip
        label={t("emergency")}
        on={emergency}
        onPress={() => setEmergency(!emergency)}
      />
      {note ? (
        <Notice text={note} tone={note === t("saved") ? "ok" : "danger"} />
      ) : null}
      <Button
        label={pending ? t("saving") : t("save")}
        onPress={save}
        pending={pending}
      />
    </Body>
  );
}

function Messenger({
  label,
  value,
  onChange,
}: {
  label: string;
  value: { mode: MessengerMode; number: string };
  onChange: (next: { mode: MessengerMode; number: string }) => void;
}) {
  const { t } = useI18n();
  const modes: { id: MessengerMode; key: MessageKey }[] = [
    { id: "same", key: "messengerSame" },
    { id: "other", key: "messengerOther" },
    { id: "none", key: "messengerNone" },
  ];
  return (
    <View style={{ gap: 8 }}>
      <T>{label}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {modes.map((mode) => (
          <Chip
            key={mode.id}
            label={t(mode.key)}
            on={value.mode === mode.id}
            onPress={() => onChange({ ...value, mode: mode.id })}
          />
        ))}
      </View>
      {value.mode === "other" ? (
        <Field
          label={label}
          value={value.number}
          onChangeText={(number) => onChange({ ...value, number })}
          keyboardType="phone-pad"
        />
      ) : null}
    </View>
  );
}

function Services({
  editor,
  services,
  cities,
  onSaved,
}: {
  editor: Editor;
  services: ServicePick[];
  cities: CityPick[];
  onSaved: (patch: Partial<Editor>) => void;
}) {
  const { t } = useI18n();
  const [query, setQuery] = useState("");
  const [primary, setPrimary] = useState(editor.primaryIds);
  const [other, setOther] = useState(editor.otherIds);
  const [cityId, setCityId] = useState(editor.cityId);
  const [cityIds, setCityIds] = useState(
    editor.cityIds.filter((item) => item !== editor.cityId),
  );
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const matches = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    const folded = foldSearch(q);
    return services.filter((s) => s.search.includes(folded)).slice(0, 20);
  }, [query, services]);
  const name = (serviceId: number) =>
    services.find((s) => s.id === serviceId)?.name ?? String(serviceId);

  function add(serviceId: number) {
    setQuery("");
    if (primary.includes(serviceId) || other.includes(serviceId)) return;
    if (primary.length < 3) setPrimary([...primary, serviceId]);
    else if (other.length < 20) setOther([...other, serviceId]);
  }

  async function save() {
    setPending(true);
    const code = await saveServices(editor.id, primary, other, cityId, cityIds);
    setPending(false);
    setNote(code ? errorText(t, code) : t("saved"));
    if (!code) {
      onSaved({
        primaryIds: primary,
        otherIds: other,
        cityId,
        cityIds: [...new Set([cityId, ...cityIds])],
      });
    }
  }

  return (
    <Body>
      <T style={{ color: colors.muted }}>{t("servicesHint")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {primary.map((serviceId) => (
          <Chip
            key={serviceId}
            label={`${name(serviceId)} ×`}
            on
            onPress={() =>
              setPrimary(primary.filter((item) => item !== serviceId))
            }
          />
        ))}
        {other.map((serviceId) => (
          <Chip
            key={serviceId}
            label={`${name(serviceId)} ×`}
            onPress={() => setOther(other.filter((item) => item !== serviceId))}
          />
        ))}
      </View>
      <Field
        label={t("searchServices")}
        value={query}
        onChangeText={setQuery}
      />
      {matches.map((service) => (
        <Pressable key={service.id} onPress={() => add(service.id)}>
          <T style={{ color: colors.primary }}>{service.name}</T>
        </Pressable>
      ))}
      <T weight="bold">{t("mainCity")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {cities.map((city) => (
          <Chip
            key={city.id}
            label={city.parentId ? `– ${city.name}` : city.name}
            on={city.id === cityId}
            onPress={() => {
              setCityId(city.id);
              setCityIds(cityIds.filter((item) => item !== city.id));
            }}
          />
        ))}
      </View>
      <T weight="bold">{t("alsoWorkIn")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {cities
          .filter((city) => city.id !== cityId)
          .map((city) => {
            const on = cityIds.includes(city.id);
            return (
              <Chip
                key={city.id}
                label={city.name}
                on={on}
                onPress={() =>
                  setCityIds(
                    on
                      ? cityIds.filter((item) => item !== city.id)
                      : [...cityIds, city.id].slice(0, 39),
                  )
                }
              />
            );
          })}
      </View>
      {note ? (
        <Notice text={note} tone={note === t("saved") ? "ok" : "danger"} />
      ) : null}
      <Button
        label={pending ? t("saving") : t("save")}
        onPress={save}
        pending={pending}
      />
    </Body>
  );
}

function Hours({
  editor,
  onSaved,
}: {
  editor: Editor;
  onSaved: (hours: Editor["hours"]) => void;
}) {
  const { t } = useI18n();
  const [days, setDays] = useState(() =>
    [1, 2, 3, 4, 5, 6, 7].map((weekday) => {
      const row = editor.hours.find((item) => item.weekday === weekday);
      return {
        weekday,
        open: Boolean(row),
        opensAt: row?.opensAt ?? "08:00",
        closesAt: row?.closesAt ?? "16:00",
      };
    }),
  );
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function save() {
    setPending(true);
    const hours = days
      .filter((day) => day.open)
      .map(({ weekday, opensAt, closesAt }) => ({
        weekday,
        opensAt,
        closesAt,
      }));
    const code = await saveHours(editor.id, hours);
    setPending(false);
    setNote(code ? errorText(t, code) : t("saved"));
    if (!code) onSaved(hours);
  }

  return (
    <Body>
      {days.map((day) => (
        <Card key={day.weekday}>
          <T weight="bold">{t(WEEKDAYS[day.weekday - 1])}</T>
          <Chip
            label={t("hoursClosed")}
            on={!day.open}
            onPress={() =>
              setDays((list) =>
                list.map((item) =>
                  item.weekday === day.weekday
                    ? { ...item, open: !item.open }
                    : item,
                ),
              )
            }
          />
          {day.open ? (
            <View style={{ flexDirection: "row", gap: 8 }}>
              <View style={{ flex: 1 }}>
                <Field
                  label=" "
                  value={day.opensAt}
                  onChangeText={(opensAt) =>
                    setDays((list) =>
                      list.map((item) =>
                        item.weekday === day.weekday
                          ? { ...item, opensAt }
                          : item,
                      ),
                    )
                  }
                />
              </View>
              <View style={{ flex: 1 }}>
                <Field
                  label=" "
                  value={day.closesAt}
                  onChangeText={(closesAt) =>
                    setDays((list) =>
                      list.map((item) =>
                        item.weekday === day.weekday
                          ? { ...item, closesAt }
                          : item,
                      ),
                    )
                  }
                />
              </View>
            </View>
          ) : null}
        </Card>
      ))}
      <Button
        label={t("hoursCopy")}
        tone="ghost"
        onPress={() => {
          const monday = days[0];
          setDays((list) =>
            list.map((item) =>
              item.weekday <= 5 ? { ...monday, weekday: item.weekday } : item,
            ),
          );
        }}
      />
      {note ? (
        <Notice text={note} tone={note === t("saved") ? "ok" : "danger"} />
      ) : null}
      <Button
        label={pending ? t("saving") : t("save")}
        onPress={save}
        pending={pending}
      />
    </Body>
  );
}

function Prices({
  editor,
  onSaved,
}: {
  editor: Editor;
  onSaved: (prices: Editor["prices"]) => void;
}) {
  const { t } = useI18n();
  const [rows, setRows] = useState(editor.prices);
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function update(index: number, patch: Partial<Editor["prices"][number]>) {
    setRows((list) =>
      list.map((row, i) => (i === index ? { ...row, ...patch } : row)),
    );
  }

  async function save() {
    setPending(true);
    const code = await savePrices(editor.id, rows);
    setPending(false);
    setNote(code ? errorText(t, code) : t("saved"));
    if (!code) onSaved(rows.filter((row) => row.name.trim()));
  }

  return (
    <Body>
      {rows.map((row, index) => (
        <Card key={index}>
          <Field
            label={t("priceName")}
            value={row.name}
            onChangeText={(name) => update(index, { name })}
            maxLength={120}
          />
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {KINDS.map((kind) => (
              <Chip
                key={kind.id}
                label={t(kind.key)}
                on={row.kind === kind.id}
                onPress={() => update(index, { kind: kind.id })}
              />
            ))}
          </View>
          {row.kind !== "on_request" && row.kind !== "free" ? (
            <Field
              label={t("priceFrom")}
              value={row.priceFrom == null ? "" : String(row.priceFrom)}
              keyboardType="decimal-pad"
              onChangeText={(value) =>
                update(index, { priceFrom: numberOrNull(value) })
              }
            />
          ) : null}
          {row.kind === "range" ? (
            <Field
              label={t("priceTo")}
              value={row.priceTo == null ? "" : String(row.priceTo)}
              keyboardType="decimal-pad"
              onChangeText={(value) =>
                update(index, { priceTo: numberOrNull(value) })
              }
            />
          ) : null}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {UNITS.map((unit) => (
              <Chip
                key={unit.id}
                label={t(unit.key)}
                on={row.unit === unit.id}
                onPress={() => update(index, { unit: unit.id })}
              />
            ))}
          </View>
          <Button
            label={t("priceRemove")}
            tone="ghost"
            onPress={() =>
              setRows((list) => list.filter((_, i) => i !== index))
            }
          />
        </Card>
      ))}
      <Button
        label={t("priceAdd")}
        tone="ghost"
        onPress={() =>
          setRows((list) => [
            ...list,
            {
              name: "",
              kind: "fixed",
              priceFrom: null,
              priceTo: null,
              unit: "job",
              serviceId: editor.primaryIds[0] ?? null,
            },
          ])
        }
      />
      {note ? (
        <Notice text={note} tone={note === t("saved") ? "ok" : "danger"} />
      ) : null}
      <Button
        label={pending ? t("saving") : t("save")}
        onPress={save}
        pending={pending}
      />
    </Body>
  );
}

function numberOrNull(value: string) {
  const cleaned = value.replace(",", ".").replace(/[^\d.]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function Photos({
  editor,
  onChange,
}: {
  editor: Editor;
  onChange: (photos: Editor["photos"]) => void;
}) {
  const { t } = useI18n();
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function add() {
    const left = 10 - editor.photos.length;
    if (left <= 0) {
      setNote(t("photosLimit"));
      return;
    }
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: left,
      quality: 0.85,
    });
    if (picked.canceled) return;
    setPending(true);
    const result = await addPhotoFiles(
      editor.id,
      picked.assets,
      editor.photos.length,
    );
    const next = await loadEditor(editor.id);
    setPending(false);
    if (next) onChange(next.photos);
    setNote(
      result.failed
        ? t("photosFailed", {
            failed: result.failed,
            total: result.saved + result.failed,
          })
        : t("saved"),
    );
  }

  return (
    <Body>
      <T style={{ color: colors.muted }}>{t("photosHint")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {editor.photos.map((photo) => (
          <View key={photo.id} style={{ width: "48%", gap: 6 }}>
            <Image
              source={{ uri: photo.url }}
              style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 12 }}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={photo.id}
            />
            {photo.isCover ? (
              <T style={{ color: colors.warmText }}>{t("photosCover")}</T>
            ) : (
              <Button
                label={t("photosMakeCover")}
                tone="ghost"
                onPress={async () => {
                  setPending(true);
                  const ok = await makeCover(editor.id, photo.id);
                  const next = ok ? await loadEditor(editor.id) : null;
                  setPending(false);
                  if (next) onChange(next.photos);
                  if (!ok) setNote(t("saveError"));
                }}
              />
            )}
            <Button
              label={t("photosDelete")}
              tone="ghost"
              onPress={async () => {
                setPending(true);
                const ok = await deletePhoto(editor.id, photo.id);
                const next = ok ? await loadEditor(editor.id) : null;
                setPending(false);
                if (next) onChange(next.photos);
                if (!ok) setNote(t("saveError"));
              }}
            />
          </View>
        ))}
      </View>
      {note ? (
        <Notice text={note} tone={note === t("saved") ? "ok" : "danger"} />
      ) : null}
      <Button label={t("photosAdd")} onPress={add} pending={pending} />
    </Body>
  );
}
