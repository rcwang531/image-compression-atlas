# %% Two similar strings ¦ 两串很像的数据
# > Each side holds 7 bits. We know only that they differ in at most one place. The receiver wants x XOR y: 1 where they differ. ¦ 两边各有 7 个比特，只知道最多有一处不同。接收方想要 x 异或 y：不同的位置为 1。
import numpy as np
import show

x = np.array([1, 0, 1, 1, 0, 0, 1])
y = np.array([1, 0, 1, 1, 1, 0, 1])
show.grid([x * 255, y * 255], title="x (top) and y (bottom), white = 1 ¦ x（上）与 y（下），白色 = 1")

# %% Both sides use the same matrix ¦ 两边用同一个矩阵
# > Column k of A is the number k in binary (the Hamming code). Each side sends 3 bits instead of 7. ¦ A 的第 k 列是数字 k 的二进制（Hamming 码）。每边只发 3 个比特，而不是 7 个。
A = np.array([[(k >> b) & 1 for k in range(1, 8)] for b in range(3)])
sent_x = A @ x % 2
sent_y = A @ y % 2
print("x sends ¦ x 发送", sent_x)
print("y sends ¦ y 发送", sent_y)

# %% Add the messages, then decode once ¦ 两份相加，再解码一次
# > A is linear, so the sum of the messages is the message of the sum. Read as a binary number, it is the place that differs. ¦ A 是线性的，所以两份消息的和就是“和”的消息。当成二进制数来读，就是不同的位置。
added = (sent_x + sent_y) % 2
place = int(added @ [1, 2, 4])
z = np.zeros(7, int)
if place:
    z[place - 1] = 1
print("decoded sum ¦ 解出的和", z)
print("correct ¦ 正确", np.array_equal(z, x ^ y))

# %% Count the bits ¦ 数一数比特
# > Rebuilding both strings needs at least 7 bits for x plus 3 to say where y differs. The sum alone took 6. The receiver never learns x or y. ¦ 要还原两串，至少需要 7 比特表示 x，再加 3 比特说明 y 哪里不同。只求和用了 6 比特，而且接收方始终不知道 x 和 y。
show.bars([14, 10, 6], labels=["send both ¦ 原样发送", "rebuild both ¦ 还原两串", "sum only ¦ 只求和"], title="Bits sent in total ¦ 总共发送的比特", mark=[2])
