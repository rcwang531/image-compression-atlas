# %% Split into even and odd samples ¦ 拆成偶数位和奇数位
# > This is the 5/3 wavelet of JPEG 2000, written as two lifting steps on whole numbers. ¦ 这是 JPEG 2000 的 5/3 小波，用两个整数提升步骤写成。
import show

x = [10, 12, 14, 15, 17, 20, 60, 62]
even, odd = x[0::2], x[1::2]
print("even: ¦ 偶数位：", even)
print("odd:  ¦ 奇数位：", odd)

# %% Predict: guess odd samples from even neighbors ¦ 预测：用偶数邻居猜奇数位
# > What is left is the detail d, near 0 where the signal is smooth. ¦ 剩下的就是细节 d，信号平滑处接近 0。
def predict(even, i):
    right = even[i + 1] if i + 1 < len(even) else even[i]     # mirror at the border ¦ 边界处镜像
    return (even[i] + right) // 2

d = [odd[i] - predict(even, i) for i in range(len(odd))]
show.bars(d, title="Detail d ¦ 细节 d")

# %% Update: turn even samples into local averages ¦ 更新：把偶数位变成局部平均
# > The correction uses only d, which the decoder will also have. ¦ 修正量只用到 d，而解码器手里也有 d。
def update(d, i):
    left = d[i - 1] if i else d[i]
    return (left + d[i] + 2) // 4

s = [even[i] + update(d, i) for i in range(len(even))]
show.bars(s, title="Average s: the half-size signal ¦ 平均 s：缩小一半的信号")

# %% Undo: same steps, backwards, with minus and plus swapped ¦ 还原：同样的步骤，倒着做，加减互换
# > predict() and update() can contain any rounding, or anything at all. The inverse computes the same numbers and takes them away. ¦ predict() 和 update() 里可以有任何取整，甚至任何运算。逆变换算出同样的数再减掉。
even_back = [s[i] - update(d, i) for i in range(len(s))]
odd_back = [d[i] + predict(even_back, i) for i in range(len(d))]
restored = [v for pair in zip(even_back, odd_back) for v in pair]
print(restored, restored == x)

# %% Even a silly predictor is reversible ¦ 再离谱的预测器也可逆
# > Reversibility comes from the structure, not from a good guess. A good guess only makes d small. ¦ 可逆性来自结构本身，不靠猜得准；猜得准只是让 d 变小。
def silly(even, i):
    return (even[i] ** 2) % 97

d2 = [odd[i] - silly(even, i) for i in range(4)]
print("details: ¦ 细节：", d2, " odd restored: ¦  奇数位还原：", [d2[i] + silly(even, i) for i in range(4)] == odd)
