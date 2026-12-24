"""Fixed 1024-square evaluation graph for ZhengPeng7/BiRefNet V1 (MIT, see NOTICE.txt).

Weights already include the V1 export's BatchNorm folding and FP16 rounding.
Keep NCHW at the two public boundaries and return logits, before sigmoid.
"""
import torch
from torch import nn
from torch.nn import functional as F


def resize(x, side):
    return F.interpolate(x, (side, side), mode="bilinear", align_corners=True)


def windows(x, count, channels):
    return (x.reshape(count, 12, count, 12, channels).permute(0, 2, 1, 3, 4)
            .reshape(count * count, 144, channels))


def shift_mask(count):
    # Swin shifts by half a window. Block wraparound across either axis.
    side = count * 12
    regions = torch.zeros(side)
    regions[-12:-6] = 1
    regions[-6:] = 2
    ids = windows(regions[:, None] * 3 + regions[None, :], count, 1)
    return ((ids != ids.transpose(1, 2)).float() * -100).unsqueeze(1)


def patches(image, side):
    # Preserve the original split order (column, row, channel).
    n = 1024 // side
    return (image.reshape(3, n, side, n, side).permute(3, 1, 0, 2, 4)
            .reshape(1, 3 * n * n, side, side))


class BiRefNet(nn.Module):
    def __init__(self, weights):
        super().__init__()
        for name, value in weights.items():
            self.register_buffer(name.replace(".", "_"), torch.from_numpy(value).float())
        for count in (2, 3, 6, 11, 22):
            self.register_buffer(f"mask_{count}", shift_mask(count))

    def param(self, name):
        return getattr(self, name.replace(".", "_"))

    def norm(self, x, name, dim):
        return F.layer_norm(x, (dim,), self.param(name + ".weight"), self.param(name + ".bias"))

    def linear(self, x, name):
        return F.linear(x, self.param(name + ".weight"), self.param(name + ".bias"))

    def conv(self, x, name, padding=0, stride=1):
        return F.conv2d(x, self.param(name + ".weight"), self.param(name + ".bias"),
                        padding=padding, stride=stride)

    def block(self, x, name, side, channels, shift):
        count = (side + 11) // 12
        padded = count * 12
        heads = channels // 32
        z = self.norm(x, name + ".norm1", channels)
        z = F.pad(z, (0, 0, 0, padded - side, 0, padded - side))
        if shift:
            z = torch.roll(z, (-6, -6), dims=(1, 2))
        qkv = self.linear(windows(z, count, channels), name + ".attn.qkv")
        q, k, v = [t.reshape(count * count, 144, heads, 32).transpose(1, 2)
                   for t in qkv.chunk(3, dim=-1)]
        # V1 stores both 1/sqrt(32) and the GELU divisor sqrt(2) as FP16.
        score = (q * 0.1767578125) @ k.transpose(-1, -2) + self.param(name + ".attn.position")
        if shift:
            score = score + getattr(self, f"mask_{count}")
        z = (score.softmax(-1) @ v).transpose(1, 2).reshape(count * count, 144, channels)
        z = self.linear(z, name + ".attn.proj")
        z = (z.reshape(count, count, 12, 12, channels).permute(0, 2, 1, 3, 4)
             .reshape(1, padded, padded, channels))
        if shift:
            z = torch.roll(z, (6, 6), dims=(1, 2))
        x = x + z[:, :side, :side, :]
        t = self.linear(self.norm(x, name + ".norm2", channels), name + ".mlp.fc1")
        return x + self.linear(t * (1 + torch.erf(t / 1.4140625)) * .5, name + ".mlp.fc2")

    def backbone(self, image, side):
        x = self.conv(image, "bb.patch_embed.proj", stride=4).permute(0, 2, 3, 1)
        x = self.norm(x, "bb.patch_embed.norm", 192)
        levels = []
        for i, depth in enumerate((2, 2, 18, 2)):
            name = f"bb.layers.{i}"
            channels = 192 << i
            for j in range(depth):
                x = self.block(x, f"{name}.blocks.{j}", side, channels, j % 2)
            levels.append(self.norm(x, f"bb.norm{i}", channels).permute(0, 3, 1, 2))
            if i < 3:
                x = torch.cat([x[:, row::2, col::2, :] for col in (0, 1) for row in (0, 1)], -1)
                x = self.norm(x, name + ".downsample.norm", 4 * channels)
                x = F.linear(x, self.param(name + ".downsample.reduction.weight"))
                side //= 2
        return levels

    def deform(self, x, name, side, kernel):
        conv = name + ".atrous_conv"
        radius = kernel // 2
        points = kernel * kernel
        offsets = self.conv(x, conv + ".offset_conv", radius).reshape(points, 2, side, side)
        modulation = 2 * torch.sigmoid(self.conv(x, conv + ".modulator_conv", radius))
        weight = self.param(conv + ".regular_conv.weight")
        # Sample from the complete feature plane for every strip. Offset pairs
        # are (y, x). grid_sample consumes (x, y) at pixel centers.
        axis = torch.arange(side, dtype=torch.float32)
        tap = torch.arange(kernel, dtype=torch.float32) - radius
        xs = (axis[None, :] + tap[:, None]).repeat(kernel, 1).reshape(points, 1, side)
        ys = (axis[None, :] + tap[:, None]).repeat_interleave(kernel, dim=0).reshape(points, side, 1)
        rows = {(256, 7): 16, (128, 7): 32, (256, 3): 64}.get((side, kernel), side)
        strips = []
        for top in range(0, side, rows):
            band = slice(top, top + rows)
            gx = offsets[:, 1, band, :] + xs
            gy = offsets[:, 0, band, :] + ys[:, band, :]
            grid = torch.stack([gx, gy], -1).reshape(1, points * rows, side, 2)
            grid = (grid + .5) * (2 / side) - 1
            sampled = F.grid_sample(x, grid, mode="bilinear", padding_mode="zeros", align_corners=False)
            sampled = sampled * modulation[:, :, band, :].reshape(1, 1, points * rows, side)
            sampled = (sampled.reshape(64, kernel, kernel, rows, side).permute(0, 3, 1, 4, 2)
                       .reshape(1, 64, rows * kernel, side * kernel))
            strips.append(F.conv2d(sampled, weight, stride=kernel))
        # Bound each row join to four inputs, as in the prepared ONNX decoder.
        if len(strips) == 16:
            strips = [torch.cat(strips[i:i + 4], dim=2) for i in range(0, 16, 4)]
        x = torch.cat(strips, dim=2) if len(strips) > 1 else strips[0]
        bn = name + ".bn."
        return F.relu(F.batch_norm(x, self.param(bn + "running_mean"), self.param(bn + "running_var"),
                                   self.param(bn + "weight"), self.param(bn + "bias")))

    def decoder_block(self, x, name, side):
        x = F.relu(self.conv(x, name + ".conv_in", 1))
        layer = name + ".dec_att"
        branches = [self.deform(x, layer + ".aspp1", side, 1)]
        for j, k in enumerate((1, 3, 7)):
            branches.append(self.deform(x, f"{layer}.aspp_deforms.{j}", side, k))
        pooled = F.relu(self.conv(x.mean((2, 3), keepdim=True), layer + ".global_avg_pool.1"))
        branches.append(pooled.expand(1, 256, side, side))
        x = F.relu(self.conv(torch.cat(branches, 1), layer + ".conv1"))
        return self.conv(x, name + ".conv_out", 1)

    def inject(self, image, level, side):
        name = f"decoder.ipt_blk{level}"
        x = self.conv(patches(image, side), name + ".conv1", 1)
        return self.conv(x, name + ".conv_out", 1)

    def forward(self, image):
        large = self.backbone(image, 256)
        small = self.backbone(resize(image, 512), 128)
        levels = [torch.cat([a, resize(b, 256 >> i)], 1)
                  for i, (a, b) in enumerate(zip(large, small))]
        x = torch.cat([resize(v, 32) for v in levels[:3]] + [levels[3]], 1)
        x = self.decoder_block(x, "squeeze_module.0", 32)
        for level in (4, 3, 2, 1):
            side = 512 >> level
            x = torch.cat([x, self.inject(image, level + 1, side)], 1)
            x = self.decoder_block(x, f"decoder.decoder_block{level}", side)
            if level > 1:
                gate = F.relu(self.conv(x, f"decoder.gdt_convs_{level}.0", 1))
                x = x * torch.sigmoid(self.conv(gate, f"decoder.gdt_convs_attn_{level}.0"))
                x = resize(x, 2 * side) + self.conv(levels[level - 2], f"decoder.lateral_block{level}.conv")
        x = torch.cat([resize(x, 1024), self.inject(image, 1, 1024)], 1)
        return self.conv(x, "decoder.conv_out1.0")
