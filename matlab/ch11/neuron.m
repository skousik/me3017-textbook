% Training one neuron with gradient descent on a mean squared error.
% ME 3017, Unit 11.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

alpha = 0.3;     % learning rate; try 0.9 and 1.1
iters = 50;
rng(7);
x = linspace(-1, 1, 20);
y = 0.8*x + 0.3 + 0.25*(rand(size(x)) - 0.5);   % noisy line

w = 0; b = 0; loss = zeros(1, iters + 1);
for k = 1:iters + 1
    o = w*x + b;                      % the neuron's output (linear activation)
    loss(k) = mean((o - y).^2);
    dw = mean(2*(o - y).*x);          % dL/dw
    db = mean(2*(o - y));             % dL/db
    w = w - alpha*dw;                 % step downhill
    b = b - alpha*db;
end

figure;
subplot(1, 2, 1); hold on;
scatter(x, y, 20, c.blue, "filled");
plot(x, w*x + b, "Color", c.orange);
xlabel("$x$"); ylabel("$y$");
subplot(1, 2, 2);
semilogy(0:iters, loss, "Color", c.blue);
xlabel("iteration"); ylabel("loss");
