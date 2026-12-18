# How LobeHub selects and runs non-chat models

Read from the local LobeHub checkout at commit `93383707733ffaa22c06ea45fe5288c7cd188776` while deciding how to build our forwarding layer. File references below are relative to that checkout.

## What it does not do

LobeHub does **not** put image, video, music, embedding, ASR, TTS, realtime or decision models into the normal chat model picker.

- `src/hooks/useSelectableChatModels.ts` builds the chat picker from `useEnabledChatModels()`.
- The shared `ModelSwitchPanel` accepts an optional `enabledList`, documented in `src/features/ModelSwitchPanel/types.ts` as: “When set (e.g. image/video generation), uses this list instead of enabled chat models.”
- The three generation pages pass their own type-filtered lists to that panel: image at `src/routes/(main)/(create)/image/features/PromptInput/index.tsx:343`, video at `.../video/features/PromptInput/index.tsx:684`, music at `.../music/features/PromptInput/index.tsx:166`.
- The AI provider store keeps separate enabled lists: `enabledChatModelList`, `enabledImageModelList`, `enabledVideoModelList`, `enabledMusicModelList`, `enabledEmbeddingModelList`, `enabledAsrModelList` (`src/store/aiInfra/slices/aiProvider/projection.ts`, built in `.../action.ts`).

## What it does instead

1. **Separate creation pages.** `/image`, `/video` and `/music` are dedicated generation screens. Their prompt input contains a type-specific model selector, and their stores call generation services (`imageService.createImage`, `videoService.createVideo`, `musicService.createMusic`) rather than the chat LLM path. The server side then calls the matching model-runtime method (`createImage`, `createVideo`, `createMusic` in `packages/model-runtime/src/core/ModelRuntime.ts`). Image and video selectors also pass a pricing mode and generation-specific model items.
2. **Agent tools for image/video generation.** Inside a normal chat, the chat model stays a chat model. LobeHub registers the built-in `builtin-tool-image-generation` and `builtin-tool-video-generation` tools (`packages/builtin-tools/src/register.ts`). Their manifests expose list-models, parameter-schema and generate/status calls; the execution runtime asks the image/video service for models and passes `provider` + `model` explicitly. For example, image generation calls `createImage` on the service and `listImageModels`; video does the same. The agent chooses an image/video model through a tool argument, not by changing the chat model.
3. **ASR is an input service.** Voice messages in the chat composer are transcribed before sending via `transcribeVoiceMessage` (`src/features/Conversation/ChatInput/transcribeVoiceMessage.ts`), using a configured speech-to-text model/provider (`voiceMessageCapability.ts`). It is not selectable as the conversation model.
4. **Embedding and decision are configured service models.** `src/features/ServiceModel/ServiceModelForm/useModelCatalog.tsx` has pickers restricted to `embedding`, `asr`, `decision`, `vision` or `chat` as the service needs. `decisionModelProviders.ts` filters only `type === 'decision'` models. These are settings for internal features, not chat model options.
5. **TTS and realtime types exist in the catalog/runtime vocabulary**, but this checkout's web chat model picker does not offer them as chat choices; we found no general chat selector for them. Their presence in Settings → 服务商 is configuration only in our inspection.

## Implication for dsh-unified-provider

A LobeHub-faithful design is:

- keep DSH's chat picker for chat/LLM routes only;
- add **per-type entry points** for generation (image, video, music, ...) with type-specific model selection and a shared forwarding/runtime layer underneath;
- for chat sessions, expose non-chat modes as **tools/commands** that take a provider + model argument, not as fake chat LLM models;
- ASR/embedding/decision-style models should be attached to the features that consume them, not to the chat selector.

Therefore a `chat type adaptor` that registers image/video/TTS models as DSH chat LLM routes would work *against* LobeHub's model, not like it. If we still build one, we should label it as a compatibility bridge and expect to translate each model type's request/response into chat-shaped text or files; it is not what LobeHub itself does. The LobeHub-style forwarding layer should sit behind dedicated UI/tool entry points.

## Correction after the user's screenshot

The user showed LobeHub's normal chat picker containing **Nano Banana 3**. In the current `model-bank`, `google/gemini-nano-banana-3` is a **`type: chat`** model with `abilities.imageOutput: true`; it is not a `type: image` entry. So LobeHub's chat picker can indeed contain image-*output* chat models, while the separate `...:image` entries belong to the generation pickers/tools. This does not change the routing facts above, but it does mean "image in the chat picker" is possible via chat models that generate images.

The user also decided that for DSH we should build a chat-type adaptor forwarding layer for **image, video and music** model types anyway, integrate **ASR** with `@deepseek-ai/dsh-experimental-voice-input-bundle`, make **embedding/decision** usable by other consumers, and defer TTS/realtime. The ASR part is implemented in `src/service/speech.ts` and `src/service/providers.ts`; the chat-type forwarding layer is not implemented yet.


## Final disposition (supersedes the forwarding plan above)

The chat-type media adapter was implemented as an experiment, then the user explicitly rejected that layer. It has been removed from the code, tests, routes and build. No image/video/music model is exposed as a chat LLM now. This file remains as research history only; do not treat its forwarding plan as shipped scope.
