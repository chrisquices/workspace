"""Export fixed-shape FP32 inference graphs from the published checkpoints."""

import importlib.util
import os
from pathlib import Path
import numpy as np
import onnxruntime as ort
import torch
from torch.nn import functional as F

from dependencies import BUILD, INPUTS


class CopyNCE(torch.nn.Module):
    """ViT-S/16 encoder and either the descriptor head or the pair fusion head."""

    def __init__(self, name):
        super().__init__()
        self.pair = name == "matcher"
        weights = torch.load(
            INPUTS / (name + ".pt"), map_location="cpu", weights_only=True
        )["model"]
        for key, value in weights.items():
            self.register_buffer(key.replace(".", "_"), value)

    def weight(self, name):
        return getattr(self, name.replace(".", "_"))

    def norm(self, x, path):
        return F.layer_norm(
            x,
            (384,),
            self.weight(path + ".weight"),
            self.weight(path + ".bias"),
            eps=1e-4,
        )

    def project(self, x, path):
        return F.linear(x, self.weight(path + ".weight"), self.weight(path + ".bias"))

    def blocks(self, x, stem, depth):
        for i in range(depth):
            p = f"{stem}.blocks.{i}."
            qkv = self.project(self.norm(x, p + "norm1"), p + "attn.qkv")
            q, k, v = (
                qkv.reshape(x.shape[0], x.shape[1], 3, 6, 64)
                .permute(2, 0, 3, 1, 4)
                .unbind()
            )
            attn = torch.softmax((q @ k.transpose(-2, -1)) / 8, dim=-1)
            x = x + self.project(
                (attn @ v).transpose(1, 2).reshape_as(x), p + "attn.proj"
            )
            x = x + self.project(
                F.gelu(self.project(self.norm(x, p + "norm2"), p + "mlp.fc1")),
                p + "mlp.fc2",
            )
        return x

    def forward(self, pixels):
        w = self.weight
        x = F.conv2d(
            pixels,
            w("encoder.patch_embed.proj.weight"),
            w("encoder.patch_embed.proj.bias"),
            stride=16,
        )
        x = torch.cat(
            (
                w("encoder.cls_token").expand(pixels.shape[0], -1, -1),
                x.flatten(2).transpose(1, 2),
            ),
            1,
        )
        x = self.blocks(x + w("encoder.pos_embed"), "encoder", 8 if self.pair else 12)
        if self.pair:
            x = torch.cat((w("fusion.cls_token"), x.reshape(1, 394, 384)), 1)
            x = self.norm(self.blocks(x, "fusion", 4), "fusion.norm")
            x = self.norm(x[:, 0], "heads.cls_head.norm")
            return self.project(x, "heads.cls_head.classifier").sigmoid()
        x = F.linear(x[:, 0], w("heads.linear_head.fc1.weight"))
        bn = "heads.linear_head.bn."
        x = F.batch_norm(
            x,
            w(bn + "running_mean"),
            w(bn + "running_var"),
            w(bn + "weight"),
            w(bn + "bias"),
        )
        return F.normalize(x, dim=1)


def audio_model():
    spec = importlib.util.spec_from_file_location("laion", INPUTS / "model.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    model = module.load(INPUTS / "model.pt")
    # Express the fixed 100 overlapping frames as a gather for ONNX.
    front = model.front
    frames = torch.arange(100)[:, None] * 160 + torch.arange(400)[None, :] + 56

    def mel(x):
        samples = F.pad(x.unsqueeze(1), (256, 256), mode="reflect").squeeze(1)[
            :, frames
        ]
        real, imag = (samples @ front.basis).chunk(2, dim=-1)
        power = (real.square() + imag.square()) @ front.fb
        return (
            power / power.mean((1, 2), keepdim=True).clamp_min(1e-12) + 1e-5
        ).log() * 0.25

    return model, mel


def graphs():
    torch.set_num_threads(2)
    torch.manual_seed(40)
    results = {}
    for name, shape in [
        ("descriptor", (1, 3, 224, 224)),
        ("matcher", (2, 3, 224, 224)),
        ("audio", (1, 16000)),
    ]:
        output = BUILD / (name + ".onnx")
        results[name] = output
        deps = [
            Path(__file__),
            INPUTS / ("model.pt" if name == "audio" else name + ".pt"),
            INPUTS / "model.py",
        ]
        if output.exists() and all(
            output.stat().st_mtime > item.stat().st_mtime for item in deps
        ):
            continue
        print("Exporting", name, flush=True)
        x = torch.randn(*shape)
        if name == "audio":
            model, mel = audio_model()
            reference = model(x).detach().numpy()
            model.front.forward = mel
        else:
            model = CopyNCE(name).eval()
            reference = model(x).detach().numpy()
        temp = output.with_suffix(".tmp")
        torch.onnx.export(
            model,
            x,
            temp,
            input_names=["input"],
            output_names=["output"],
            opset_version=17,
            dynamo=False,
            external_data=False,
        )
        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 2
        session = ort.InferenceSession(
            str(temp), sess_options=opts, providers=["CPUExecutionProvider"]
        )
        actual = session.run(None, {"input": x.numpy()})[0]
        np.testing.assert_allclose(actual, reference, atol=2e-5, rtol=2e-4)
        del session, model
        os.replace(temp, output)
    return results
