import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, Switch, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { normalizePhone } from "@trazim/shared";
import { useAuth } from "@/auth";
import {
  createInquiry,
  namesFor,
  searchCities,
  searchServices,
  type PickItem,
  type When,
} from "@/data";
import { useI18n, type MessageKey } from "@/i18n";
import { colors } from "@/theme";
import { Button, Field, Header, Notice, T } from "@/ui";

const DRAFT_KEY = "trazim.inquiry";
const NEXT_KEY = "trazim.auth.next";
const WHEN: When[] = ["asap", "this_week", "this_month", "flexible"];
const WHEN_KEY: Record<When, MessageKey> = {
  asap: "whenAsap",
  this_week: "whenWeek",
  this_month: "whenMonth",
  flexible: "whenFlex",
};

type Draft = {
  key: string;
  serviceId: number | null;
  serviceLabel: string;
  cityId: number | null;
  cityLabel: string;
  body: string;
  preferredTime: When;
  budget: string;
  urgent: boolean;
  phone: string;
  savedAt: number;
};

export default function InquiryScreen() {
  const params = useLocalSearchParams<{
    serviceId?: string;
    cityId?: string;
    businessId?: string;
    businessName?: string;
  }>();
  const businessId = params.businessId || null;
  const businessName = params.businessName || "";
  const { t, locale } = useI18n();
  const { userId, ready } = useAuth();
  const router = useRouter();
  const [service, setService] = useState<PickItem | null>(null);
  const [city, setCity] = useState<PickItem | null>(null);
  const [serviceQuery, setServiceQuery] = useState("");
  const [cityQuery, setCityQuery] = useState("");
  const [suggestions, setSuggestions] = useState<PickItem[]>([]);
  const [active, setActive] = useState<"service" | "city" | null>(null);
  const [body, setBody] = useState("");
  const [when, setWhen] = useState<When>("asap");
  const [budget, setBudget] = useState("");
  const [urgent, setUrgent] = useState(false);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const key = businessId ?? `${params.serviceId ?? ""}-${params.cityId ?? ""}`;

  useEffect(() => {
    const serviceId = Number(params.serviceId);
    const cityId = Number(params.cityId);
    if (!serviceId || !cityId) return;
    namesFor(serviceId, cityId, locale).then((names) => {
      if (names.service) {
        setService({ id: serviceId, label: names.service });
        setServiceQuery(names.service);
      }
      if (names.city) {
        setCity({ id: cityId, label: names.city });
        setCityQuery(names.city);
      }
    });
  }, [params.serviceId, params.cityId, locale]);

  useEffect(() => {
    if (!ready || !userId) return;
    AsyncStorage.getItem(DRAFT_KEY)
      .then((raw) => {
        if (!raw) return;
        const draft = JSON.parse(raw) as Draft;
        if (draft.key !== key || Date.now() - draft.savedAt > 24 * 3600_000)
          return;
        setService(
          draft.serviceId
            ? { id: draft.serviceId, label: draft.serviceLabel }
            : null,
        );
        setCity(
          draft.cityId ? { id: draft.cityId, label: draft.cityLabel } : null,
        );
        setServiceQuery(draft.serviceLabel);
        setCityQuery(draft.cityLabel);
        setBody(draft.body);
        setWhen(draft.preferredTime);
        setBudget(draft.budget);
        setUrgent(draft.urgent);
        setPhone(draft.phone);
        setNotice(t("draftRestored"));
      })
      .catch(() => {});
  }, [ready, userId, key, t]);

  useEffect(() => {
    if (!active) return;
    const query = active === "service" ? serviceQuery : cityQuery;
    const handle = setTimeout(() => {
      const run = active === "service" ? searchServices : searchCities;
      run(query, locale)
        .then(setSuggestions)
        .catch(() => setSuggestions([]));
    }, 200);
    return () => clearTimeout(handle);
  }, [active, serviceQuery, cityQuery, locale]);

  async function submit() {
    setError(null);
    if (!service) return setError(t("errService"));
    if (!city) return setError(t("errCity"));
    if (body.trim().length < 20) return setError(t("errBody"));
    let budgetEur: number | null = null;
    if (budget.trim()) {
      if (!/^\d+$/.test(budget.trim())) return setError(t("errBudget"));
      budgetEur = Number(budget.trim());
      if (budgetEur < 1 || budgetEur > 100_000) return setError(t("errBudget"));
    }
    const normalized = normalizePhone(phone);
    if (!normalized) return setError(t("errPhone"));
    if (!userId) {
      const draft: Draft = {
        key,
        serviceId: service.id,
        serviceLabel: service.label,
        cityId: city.id,
        cityLabel: city.label,
        body,
        preferredTime: when,
        budget,
        urgent,
        phone,
        savedAt: Date.now(),
      };
      await AsyncStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      await AsyncStorage.setItem(
        NEXT_KEY,
        `/inquiry?serviceId=${service.id}&cityId=${city.id}&businessId=${businessId ?? ""}&businessName=${encodeURIComponent(businessName)}`,
      );
      router.push({ pathname: "/login", params: { reason: "inquiry" } });
      return;
    }
    setPending(true);
    const result = await createInquiry({
      userId,
      serviceId: service.id,
      cityId: city.id,
      businessId,
      body: body.trim(),
      preferredTime: when,
      budgetEur,
      urgent,
      phone: normalized,
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error === "limit" ? t("errLimit") : t("errGeneric"));
      return;
    }
    await AsyncStorage.removeItem(DRAFT_KEY);
    setDone(businessId ? t("sentBusiness") : t("sent"));
  }

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <Header back title={t("inquiry")} />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ padding: 16, gap: 14 }}
      >
        <T weight="extra" style={{ fontSize: 26, lineHeight: 32 }}>
          {businessName
            ? t("inquiryTitleBusiness", { name: businessName })
            : t("inquiryTitle")}
        </T>
        <T style={{ color: colors.muted, lineHeight: 22 }}>
          {businessId ? t("inquiryTextBusiness") : t("inquiryText")}
        </T>
        {notice ? <Notice text={notice} tone="ok" /> : null}
        {done ? (
          <View style={{ gap: 12 }}>
            <Notice text={done} tone="ok" />
            <Button
              label={t("seeReplies")}
              onPress={() => router.replace("/inquiries")}
            />
          </View>
        ) : (
          <>
            <Field
              label={t("service")}
              value={serviceQuery}
              placeholder={t("chooseService")}
              onChangeText={(value) => {
                setServiceQuery(value);
                setService(null);
                setActive("service");
              }}
              onFocus={() => setActive("service")}
            />
            <Field
              label={t("city")}
              value={cityQuery}
              placeholder={t("chooseCity")}
              onChangeText={(value) => {
                setCityQuery(value);
                setCity(null);
                setActive("city");
              }}
              onFocus={() => setActive("city")}
            />
            {active && suggestions.length ? (
              <View>
                {suggestions.map((item) => (
                  <Pressable
                    key={`${active}-${item.id}`}
                    onPress={() => {
                      if (active === "service") {
                        setService(item);
                        setServiceQuery(item.label);
                      } else {
                        setCity(item);
                        setCityQuery(item.label);
                      }
                      setActive(null);
                    }}
                    style={{ paddingVertical: 10 }}
                  >
                    <T>{item.label}</T>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <Field
              label={t("what")}
              value={body}
              placeholder={t("whatPh")}
              onChangeText={setBody}
              multiline
              style={{
                minHeight: 120,
                textAlignVertical: "top",
                paddingTop: 12,
              }}
            />
            <View style={{ gap: 8 }}>
              <T>{t("when")}</T>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {WHEN.map((option) => (
                  <Pressable
                    key={option}
                    onPress={() => setWhen(option)}
                    style={{
                      borderRadius: 999,
                      paddingHorizontal: 12,
                      paddingVertical: 8,
                      backgroundColor:
                        when === option ? colors.primary : colors.card,
                      borderWidth: 1,
                      borderColor:
                        when === option ? colors.primary : colors.line,
                    }}
                  >
                    <T
                      style={{
                        color: when === option ? colors.onPrimary : colors.text,
                      }}
                    >
                      {t(WHEN_KEY[option])}
                    </T>
                  </Pressable>
                ))}
              </View>
            </View>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <Switch value={urgent} onValueChange={setUrgent} />
              <T style={{ flex: 1 }}>{t("urgent")}</T>
            </View>
            <Field
              label={t("budget")}
              value={budget}
              placeholder={t("budgetPh")}
              onChangeText={setBudget}
              keyboardType="number-pad"
            />
            <Field
              label={t("phone")}
              value={phone}
              placeholder="+382 67 000 000"
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />
            <T style={{ color: colors.muted, fontSize: 13, lineHeight: 18 }}>
              {t("phoneHint")}
            </T>
            {error ? <Notice text={error} /> : null}
            <Button
              label={pending ? t("sending") : t("send")}
              onPress={submit}
              pending={pending}
            />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
