### compose.yml 作成

### グラボ見えない

```
rin@asus-windows-2-wsl:~/devspace/private/prsk_x_reader$ nvidia-smi
Thu Aug 27 18:13:00 2026
+-----------------------------------------------------------------------------------------+
| NVIDIA-SMI 595.58.02 Driver Version: 595.97 CUDA Version: 13.2 |
+-----------------------------------------+------------------------+----------------------+
| GPU Name Persistence-M | Bus-Id Disp.A | Volatile Uncorr. ECC |
| Fan Temp Perf Pwr:Usage/Cap | Memory-Usage | GPU-Util Compute M. |
| | | MIG M. |
|=========================================+========================+======================|
| 0 NVIDIA GeForce RTX 3060 Ti On | 00000000:08:00.0 On | N/A |
| 0% 48C P8 22W / 225W | 1734MiB / 8192MiB | 19% Default |
| | | N/A |
+-----------------------------------------+------------------------+----------------------+

+-----------------------------------------------------------------------------------------+
| Processes: |
| GPU GI CI PID Type Process name GPU Memory |
| ID ID Usage |
|=========================================================================================|
| No running processes found |
+-----------------------------------------------------------------------------------------+
rin@asus-windows-2-wsl:~/devspace/private/prsk_x_reader$ docker context show
default
rin@asus-windows-2-wsl:~/devspace/private/prsk_x_reader$ docker info | grep -i -E 'nvidia|runtime|runtimes'
Runtimes: runc io.containerd.runc.v2
Default Runtime: runc
rin@asus-windows-2-wsl:~/devspace/private/prsk_x_reader$ docker run --rm --gpus all nvidia/cuda:12.8.1-base-ubuntu24.04 nvidia-smi
docker: Error response from daemon: failed to discover GPU vendor from CDI: no known GPU vendor found

Run 'docker run --help' for more information
rin@asus-windows-2-wsl:~/devspace/private/prsk_x_reader$
```

WSLにdockerが入っておりグラボが読めていなかった

### ドライバ当てる

```
curl -fsSL https://nvidia.github.io/libnvidia-container/gpgkey \
  | sudo gpg --dearmor -o /usr/share/keyrings/nvidia-container-toolkit-keyring.gpg

curl -s -L https://nvidia.github.io/libnvidia-container/stable/deb/nvidia-container-toolkit.list \
| sed 's#deb https://#deb [signed-by=/usr/share/keyrings/nvidia-container-toolkit-keyring.gpg] https://#g' \
| sudo tee /etc/apt/sources.list.d/nvidia-container-toolkit.list

sudo apt update
sudo apt install -y nvidia-container-toolkit

rin@asus-windows-2-wsl:~/devspace/private/prsk_x_reader$ sudo nvidia-ctk runtime configure --runtime=docker
INFO[0000] Config file does not exist; using empty config
INFO[0000] Wrote updated config to /etc/docker/daemon.json
INFO[0000] It is recommended that docker daemon be restarted.
```

### 完全勝利

```
rin@asus-windows-2-wsl:~/devspace/private/prsk_x_reader$ docker run --rm --gpus all nvidia/cuda:12.8.1-base-ubuntu24.04 nvidia-smi
Thu Aug 27 09:19:08 2026
+-----------------------------------------------------------------------------------------+
| NVIDIA-SMI 595.58.02              Driver Version: 595.97         CUDA Version: 13.2     |
+-----------------------------------------+------------------------+----------------------+
| GPU  Name                 Persistence-M | Bus-Id          Disp.A | Volatile Uncorr. ECC |
| Fan  Temp   Perf          Pwr:Usage/Cap |           Memory-Usage | GPU-Util  Compute M. |
|                                         |                        |               MIG M. |
|=========================================+========================+======================|
|   0  NVIDIA GeForce RTX 3060 Ti     On  |   00000000:08:00.0  On |                  N/A |
|  0%   54C    P3             62W /  225W |    1776MiB /   8192MiB |      2%      Default |
|                                         |                        |                  N/A |
+-----------------------------------------+------------------------+----------------------+

+-----------------------------------------------------------------------------------------+
| Processes:                                                                              |
|  GPU   GI   CI              PID   Type   Process name                        GPU Memory |
|        ID   ID                                                               Usage      |
|=========================================================================================|
|  No running processes found                                                             |
+-----------------------------------------------------------------------------------------+
```

### モデルのインストール

```
rin@asus-windows-2-wsl:~/devspace/private/prsk_x_reader$ docker exec -it ollama ollama pull qwen3:8b
pulling manifest 
pulling a3de86cd1c13: 100% ▕███████████████████████████████████████████████████████████████████████████████ ▏ 5.2 GB/5.2 GB  329 MB/s      0s
verifying sha256 digest 
writing manifest 
success 
```
