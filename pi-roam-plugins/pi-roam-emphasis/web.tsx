import { collect, defineFacet, Translations } from "@earendil-works/pi-roam/v1";
import { ErrorLine, pageHold, TitleIcon, useAction, useMessages } from "@earendil-works/pi-roam/v1/web";
import { preferenceSection, usePreference } from "@earendil-works/pi-roam/v1/web/preferences";
import { useLayoutEffect } from "react";
import { decorate } from "./decorate.ts";
import { installIcons } from "./icons.ts";
import { type Appearance, appearance, emphasis, looks } from "./plugin.ts";
import "./emphasis.css";
import styles from "./settings.module.css";

const messages = emphasis.messages(
	{
		en: {
			title: "Emphasis",
			look: "Status labels",
			soft: "Soft",
			line: "Outline",
			fill: "Solid",
			text: "Minimal",
			icons: "Label and heading icons",
			bold: "Colored bold text",
			ok: "Done",
			bad: "Failed",
			ask: "Needs you",
			example: "Evaluation",
			sample: "All images are ready.",
			hint: "Changes are saved to your account and appear in assistant replies.",
			failed: "Could not save your preference. Try again.",
		},
		"zh-Hans": {
			title: "回复强调",
			look: "标签样式",
			soft: "柔和",
			line: "描边",
			fill: "实色",
			text: "极简",
			icons: "标签及标题图标",
			bold: "彩色粗体",
			ok: "已完成",
			bad: "失败",
			ask: "需要确认",
			example: "评测结果",
			sample: "图像已全部保存。",
			hint: "选择后自动保存到你的账户，立即应用于助手回复。",
			failed: "未能保存偏好，请重试。",
		},
		"zh-Hant": {
			title: "回覆強調",
			look: "標籤樣式",
			soft: "柔和",
			line: "描邊",
			fill: "實色",
			text: "極簡",
			icons: "標籤及標題圖示",
			bold: "彩色粗體",
			ok: "已完成",
			bad: "失敗",
			ask: "需要確認",
			example: "評測結果",
			sample: "圖片已全部儲存。",
			hint: "選擇後自動儲存至你的帳戶，立即套用於助手回覆。",
			failed: "未能儲存偏好，請重試。",
		},
	},
	"settings",
);

function Settings() {
	const { t } = useMessages(messages);
	const [value, setValue] = usePreference(appearance);
	const action = useAction();
	function save(patch: Partial<Appearance>) {
		void action.overlap((ctx) => setValue({ ...value, ...patch }, ctx));
	}
	return (
		<fieldset className={styles.settings} disabled={action.pending}>
			<legend>{t("look")}</legend>
			<div className={styles.choices} data-gcy-icons={value.icons ? "" : undefined}>
				{looks.map((look) => (
					<label key={look} className={styles.choice} data-gcy-preview="" data-gcy-look={look}>
						<span className={styles.name}>
							<input
								type="radio"
								name="gcy-emphasis-look"
								value={look}
								checked={value.look === look}
								onChange={() => save({ look })}
							/>
							{t(look)}
						</span>
						<span aria-hidden="true" className={styles.samples}>
							{(["ok", "bad", "ask"] as const).map((tone) => (
								<span key={tone} data-gcy-tone={tone}>
									{t(tone)}
								</span>
							))}
						</span>
					</label>
				))}
			</div>
			{(["icons", "bold"] as const).map((key) => (
				<label key={key} className={styles.toggle}>
					{t(key)}
					<input
						type="checkbox"
						name={key}
						checked={value[key]}
						onChange={(event) => save({ [key]: event.currentTarget.checked })}
					/>
				</label>
			))}
			<div
				className={styles.preview}
				data-gcy-look={value.look}
				data-gcy-icons={value.icons ? "" : undefined}
				data-gcy-bold={value.bold ? "" : undefined}
				data-gcy-preview=""
			>
				<div data-gcy-heading="result">{t("example")}</div>
				<span data-gcy-tone="ok">{t("ok")}</span> 1,200 <strong>RGBA</strong> · {t("sample")}
			</div>
			{action.error ? <ErrorLine text={t("failed")} /> : <p>{t("hint")}</p>}
		</fieldset>
	);
}

function Runtime() {
	const [options] = usePreference(appearance);
	useLayoutEffect(installIcons, []);
	useLayoutEffect(() => decorate(options), [options]);
	return null;
}

export default defineFacet((_host, self) => {
	collect(self, Translations, messages.translations);
	preferenceSection(self, {
		name: "gcy-emphasis",
		title: messages.message("title"),
		icon: TitleIcon,
		component: Settings,
	});
	pageHold(self, Runtime);
});
