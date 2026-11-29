import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { useRequireUser } from "@/auth";
import {
  formatDay,
  loadInquiries,
  money,
  revealInquiry,
  sendReply,
  type InquiryItem,
} from "@/data";
import { useNavTitle } from "@/chrome";
import { haptic } from "@/haptics";
import { useI18n } from "@/i18n";
import { colors } from "@/theme";
import { Body, Button, Card, Field, Loading, Notice, T } from "@/ui";
import { whenLabel } from "../inquiries";

export default function InquiryScreen() {
  const { id, inquiryId } = useLocalSearchParams<{
    id: string;
    inquiryId: string;
  }>();
  const auth = useRequireUser();
  const { t, locale } = useI18n();
  useNavTitle(t("inquiries"));
  const [row, setRow] = useState<InquiryItem | null | undefined>(undefined);
  const [reply, setReply] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [contact, setContact] = useState<{
    phone: string;
    name: string | null;
  } | null>(null);

  useEffect(() => {
    if (!auth.ready || !id || !inquiryId) return;
    let active = true;
    loadInquiries(id, locale)
      .then((list) => {
        if (!active) return;
        const found = list.find((item) => item.id === inquiryId) ?? null;
        setRow(found);
        setSent(found?.reply ?? null);
        setReply(found?.reply ?? "");
      })
      .catch(() => {
        if (active) setRow(null);
      });
    return () => {
      active = false;
    };
  }, [auth.ready, id, inquiryId, locale]);

  async function submit() {
    if (!id || !inquiryId) return;
    const text = reply.trim();
    const previous = sent;
    setSent(text);
    setPending(true);
    setError(null);
    const code = await sendReply(inquiryId, id, reply);
    setPending(false);
    if (code) {
      setSent(previous);
      setError(code);
      return;
    }
    haptic("success");
  }

  async function reveal() {
    if (!id || !inquiryId) return;
    setPending(true);
    setError(null);
    const result = await revealInquiry(inquiryId, id);
    setPending(false);
    if ("error" in result) {
      setError(result.error ?? "generic");
      return;
    }
    setContact(result);
  }

  const when = row ? whenLabel(t, row.when) : "";

  return (
    <View style={{ flex: 1 }}>
      {!auth.ready || row === undefined ? (
        <Loading />
      ) : !row ? (
        <View style={{ padding: 20 }}>
          <Notice text={t("notFound")} tone="muted" />
        </View>
      ) : (
        <Body>
          <T weight="extra" style={{ fontSize: 24 }}>
            {row.service} · {row.city}
          </T>
          <T style={{ color: colors.muted }}>
            {formatDay(row.createdAt, locale)}
            {when ? ` · ${when}` : ""}
            {row.budget != null
              ? ` · ${t("budget", { amount: money(row.budget, locale) })}`
              : ""}
          </T>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {row.urgent ? (
              <T style={{ color: colors.danger }}>{t("urgent")}</T>
            ) : null}
            {row.direct ? (
              <T style={{ color: colors.primary }}>{t("direct")}</T>
            ) : null}
          </View>
          <Card>
            <T style={{ lineHeight: 22 }}>{row.body}</T>
          </Card>
          {sent ? (
            <Card>
              <T weight="bold">{t("yourReply")}</T>
              <T style={{ lineHeight: 22 }}>{sent}</T>
              <Notice text={t("replySent")} tone="ok" />
            </Card>
          ) : (
            <Card>
              <Field
                label={t("reply")}
                hint={t("replyPlaceholder")}
                value={reply}
                onChangeText={setReply}
                lines={4}
                maxLength={2000}
              />
              <Button label={t("reply")} onPress={submit} pending={pending} />
            </Card>
          )}
          {contact ? (
            <Card>
              {contact.name ? <T weight="bold">{contact.name}</T> : null}
              <Button
                label={`${t("call")} ${contact.phone}`}
                onPress={() =>
                  Linking.openURL(`tel:${contact.phone.replace(/[^\d+]/g, "")}`)
                }
              />
            </Card>
          ) : (
            <Card>
              <Button
                label={t("reveal")}
                onPress={reveal}
                pending={pending && !sent && reply.trim().length >= 10}
                disabled={pending}
              />
              {row.revealed ? (
                <T style={{ color: colors.muted, fontSize: 13 }}>
                  {t("contacted")}
                </T>
              ) : null}
            </Card>
          )}
          {error ? (
            <Notice
              text={
                error === "body"
                  ? t("replyShort")
                  : error === "duplicate"
                    ? t("replyDuplicate")
                    : error === "limit"
                      ? t("revealLimit")
                      : t("genericError")
              }
            />
          ) : null}
        </Body>
      )}
    </View>
  );
}
